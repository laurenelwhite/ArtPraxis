/**
 * Route-level security regression tests. Token verification, quota storage,
 * the OpenAI client, and upstream fetch are all faked — no paid or network calls.
 */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { NextRequest } from "next/server";
import type OpenAI from "openai";
import { createMemoryQuotaStore } from "../src/lib/server/generation-quota";
import {
  STAGE_REQUEST_MAX_BYTES,
  TUTORIAL_REQUEST_MAX_BYTES,
} from "../src/lib/server/read-json-body";
import { setSecurityDepsForTesting } from "../src/lib/server/security-deps";

// `server-only` throws outside the React Server bundle; Next resolves it to empty.js there.
const serverOnlyStub = pathToFileURL(path.resolve("node_modules/server-only/empty.js")).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return { url: serverOnlyStub, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const BUCKET = "test-bucket.firebasestorage.app";
const TOKEN_A = "user-a.payload.signature";
const TOKEN_B = "user-b.payload.signature";

const savedEnv = { ...process.env };
process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET = BUCKET;
process.env.FIREBASE_STORAGE_BUCKET = BUCKET;
delete process.env.ALLOWED_STORAGE_BUCKETS;
process.env.OPENAI_API_KEY = "test-key-not-used";
process.env.ENABLE_STAGE_IMAGE_GEN = "false";

type Routes = {
  tutorial: typeof import("../src/app/api/generate-tutorial/route");
  stages: typeof import("../src/app/api/generate-stage-images/route");
  proxy: typeof import("../src/app/api/image-proxy/route");
  availability: typeof import("../src/app/api/generation-availability/route");
};
let routes: Routes;

before(async () => {
  routes = {
    tutorial: await import("../src/app/api/generate-tutorial/route"),
    stages: await import("../src/app/api/generate-stage-images/route"),
    proxy: await import("../src/app/api/image-proxy/route"),
    availability: await import("../src/app/api/generation-availability/route"),
  };
});

after(() => {
  process.env = savedEnv;
});

let quotaStore: ReturnType<typeof createMemoryQuotaStore>;
let openaiCalls: number;
let tutorialOutput: unknown;
let tutorialModelInput: Record<string, unknown> | undefined;
const realFetch = globalThis.fetch;

beforeEach(() => {
  process.env.GEN_QUOTA_TUTORIALS_PER_DAY = "10";
  process.env.GEN_QUOTA_IMAGES_PER_DAY = "30";
  process.env.GEN_QUOTA_MAX_CONCURRENT = "2";
  quotaStore = createMemoryQuotaStore();
  openaiCalls = 0;
  tutorialOutput = null;
  tutorialModelInput = undefined;
  setSecurityDepsForTesting({
    verifyIdToken: async (token) => {
      if (token === TOKEN_A) return { uid: "user-a" };
      if (token === TOKEN_B) return { uid: "user-b" };
      throw Object.assign(new Error("invalid"), { code: "auth/argument-error" });
    },
    quotaStore,
    openai: () =>
      ({
        responses: {
          parse: async (params: Record<string, unknown>) => {
            tutorialModelInput = params;
            assert.equal(params.model, "gpt-6.1-terra");
            assert.deepEqual(params.reasoning, { effort: "none" });
            assert.equal(params.max_output_tokens, 6500);
            openaiCalls += 1;
            return { output_parsed: tutorialOutput };
          },
        },
        images: {
          edit: async () => {
            openaiCalls += 1;
            throw new Error("paid image generation must not run in tests");
          },
        },
      }) as unknown as OpenAI,
  });
});

afterEach(() => {
  setSecurityDepsForTesting(null);
  globalThis.fetch = realFetch;
  delete process.env.GEN_QUOTA_TUTORIALS_PER_DAY;
  delete process.env.GEN_QUOTA_IMAGES_PER_DAY;
  delete process.env.GEN_QUOTA_MAX_CONCURRENT;
});

function storageUrl(objectPath: string) {
  return `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(objectPath)}?alt=media&token=t`;
}

function post(url: string, body: unknown, token?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  return new NextRequest(`http://localhost${url}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function postRaw(url: string, json: string, token?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  return new NextRequest(`http://localhost${url}`, {
    method: "POST",
    headers,
    body: json,
  });
}

function jsonOfByteLength(fields: Record<string, unknown>, targetBytes: number) {
  const skeleton = JSON.stringify({ ...fields, pad: "" });
  const room = targetBytes - Buffer.byteLength(skeleton, "utf8");
  if (room < 0) throw new Error(`payload skeleton exceeds ${targetBytes} bytes`);
  const json = JSON.stringify({ ...fields, pad: "a".repeat(room) });
  if (Buffer.byteLength(json, "utf8") !== targetBytes) {
    throw new Error(`expected ${targetBytes} bytes, got ${Buffer.byteLength(json, "utf8")}`);
  }
  return json;
}

function streamPost(
  url: string,
  opts: {
    token?: string;
    chunks: Uint8Array[];
    contentLength?: string;
    onPull?: () => void;
    onCancel?: () => void;
    /** When set, further pulls repeat this chunk instead of closing the stream. */
    repeat?: Uint8Array;
    maxPulls?: number;
  },
) {
  const pending = opts.chunks.slice();
  let pulls = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulls += 1;
      opts.onPull?.();
      if (pulls > (opts.maxPulls ?? 8)) {
        controller.error(new Error("stream was not cancelled"));
        return;
      }
      const next = pending.shift() ?? opts.repeat;
      if (next) controller.enqueue(next);
      else controller.close();
    },
    cancel() {
      opts.onCancel?.();
    },
  });
  const headers = new Headers({ "content-type": "application/json" });
  if (opts.token) headers.set("authorization", `Bearer ${opts.token}`);
  if (opts.contentLength !== undefined) headers.set("content-length", opts.contentLength);
  return new NextRequest(`http://localhost${url}`, {
    method: "POST",
    headers,
    body: stream,
  });
}

function get(url: string, token?: string) {
  return new NextRequest(`http://localhost${url}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

function validTutorial() {
  return {
    title: "Test lesson",
    overview: "A short overview.",
    difficulty: "beginner",
    estimatedMinutes: 45,
    composition: {
      focalPoint: "Center subject",
      majorShapes: ["bowl", "cloth"],
      valuePlan: "Light left, dark right",
      lightDirection: "From upper left",
    },
    visualGuides: {
      focalPoint: { x: 50, y: 40, label: "Focus" },
      lightArrow: { start: { x: 10, y: 10 }, end: { x: 40, y: 40 }, label: "Light" },
      regions: [
        { x: 10, y: 10, width: 20, height: 20, label: "Shape", type: "major-shape" },
        { x: 40, y: 40, width: 20, height: 20, label: "Shadow", type: "shadow" },
        { x: 60, y: 20, width: 15, height: 15, label: "Light", type: "highlight" },
      ],
      suggestedCrop: null,
    },
    valueMap: {
      lights: "Highlights on rim",
      midtones: "Cloth midtones",
      darks: "Cast shadow",
      squintTest: "Big light/dark masses hold",
    },
    materials: [{ item: "Round brush", purpose: "Washes", required: true }],
    palette: [
      { name: "Ultramarine", hex: "#1F3A93", role: "Cool", mixingNote: "Thin", ratio: "1:4" },
      { name: "Burnt Sienna", hex: "#A0522D", role: "Warm", mixingNote: "Earthy", ratio: "neat" },
      { name: "Yellow Ochre", hex: "#C7A84A", role: "Earth", mixingNote: "Mute", ratio: "touch" },
    ],
    creativeChoices: ["Simplify background", "Keep edges soft"],
    steps: Array.from({ length: 6 }, (_, i) => ({
      order: i + 1,
      title: `Step ${i + 1}`,
      objective: "Practice",
      instruction: "Paint carefully",
      technique: "Wash",
      checkpoint: "Check values",
      commonMistake: "Too dark too soon",
      estimatedMinutes: 5,
      focusBox: null,
      paletteNames: ["Ultramarine"],
      visualCue: "Soft edge",
    })),
  };
}

const tutorialBody = {
  imageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
  medium: "watercolor",
  skillLevel: "beginner",
};

describe("GET /api/generation-availability", () => {
  async function bodyOf(res: Response) {
    return res.json() as Promise<Record<string, unknown>>;
  }

  it("returns 401 for an anonymous request without calling OpenAI or reserving quota", async () => {
    const res = await routes.availability.GET(get("/api/generation-availability"));
    assert.equal(res.status, 401);
    const json = await bodyOf(res);
    assert.equal(json.code, "ERR_UNAUTHENTICATED");
    assert.equal("available" in json, false);
    assert.equal(openaiCalls, 0);
    assert.equal(quotaStore.state.get("user-a"), undefined);
  });

  it("reports unavailable for a missing model credential without revealing why", async () => {
    const previous = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      const res = await routes.availability.GET(get("/api/generation-availability", TOKEN_A));
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "no-store");
      assert.deepEqual(await bodyOf(res), { available: false });
      assert.equal(openaiCalls, 0);
      assert.equal(quotaStore.state.get("user-a"), undefined);
    } finally {
      process.env.OPENAI_API_KEY = previous;
    }
  });

  it("reports unavailable when the tutorial quota is zero and does not reserve it", async () => {
    process.env.GEN_QUOTA_TUTORIALS_PER_DAY = "0";
    const res = await routes.availability.GET(get("/api/generation-availability", TOKEN_A));
    assert.equal(res.status, 200);
    assert.deepEqual(await bodyOf(res), { available: false });
    assert.equal(openaiCalls, 0);
    assert.equal(quotaStore.state.get("user-a"), undefined);
  });

  it("reports available without reserving quota when a tutorial can be started", async () => {
    process.env.GEN_QUOTA_IMAGES_PER_DAY = "0";
    const res = await routes.availability.GET(get("/api/generation-availability", TOKEN_A));
    assert.equal(res.status, 200);
    assert.deepEqual(await bodyOf(res), { available: true });
    assert.equal(openaiCalls, 0);
    assert.equal(quotaStore.state.get("user-a"), undefined);
  });
});

describe("POST /api/generate-tutorial", () => {
  it("returns 401 for an anonymous request without calling OpenAI", async () => {
    const res = await routes.tutorial.POST(post("/api/generate-tutorial", tutorialBody));
    assert.equal(res.status, 401);
    assert.equal((await res.json()).code, "ERR_UNAUTHENTICATED");
    assert.equal(openaiCalls, 0);
  });

  it("returns 401 for an invalid token", async () => {
    const res = await routes.tutorial.POST(
      post("/api/generate-tutorial", tutorialBody, "forged.token.value"),
    );
    assert.equal(res.status, 401);
    assert.equal((await res.json()).code, "ERR_INVALID_TOKEN");
    assert.equal(openaiCalls, 0);
  });

  it("returns a public message when the model credential is missing and does not reserve quota", async () => {
    const previous = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      const res = await routes.tutorial.POST(post("/api/generate-tutorial", tutorialBody, TOKEN_A));
      assert.equal(res.status, 500);
      const json = await res.json();
      assert.equal(json.error, "Lesson writing is unavailable right now.");
      assert.equal(JSON.stringify(json).includes("OPENAI"), false);
      assert.equal(JSON.stringify(json).includes("API_KEY"), false);
      assert.equal(openaiCalls, 0);
      assert.equal(quotaStore.state.get("user-a"), undefined);
    } finally {
      process.env.OPENAI_API_KEY = previous;
    }
  });

  it("returns 429 when the user's daily quota is exhausted", async () => {
    process.env.GEN_QUOTA_TUTORIALS_PER_DAY = "0";
    const res = await routes.tutorial.POST(post("/api/generate-tutorial", tutorialBody, TOKEN_A));
    assert.equal(res.status, 429);
    assert.equal((await res.json()).code, "ERR_QUOTA_EXCEEDED");
    assert.ok(res.headers.get("retry-after"));
    assert.equal(openaiCalls, 0);
  });

  it("returns 429 when paid quotas are missing", async () => {
    delete process.env.GEN_QUOTA_TUTORIALS_PER_DAY;
    delete process.env.GEN_QUOTA_IMAGES_PER_DAY;
    delete process.env.GEN_QUOTA_MAX_CONCURRENT;
    const res = await routes.tutorial.POST(post("/api/generate-tutorial", tutorialBody, TOKEN_A));
    assert.equal(res.status, 429);
    assert.equal((await res.json()).code, "ERR_QUOTA_EXCEEDED");
    assert.equal(openaiCalls, 0);
  });

  it("returns 413 for a reference over 10 MB without calling OpenAI", async () => {
    const decoded = 10 * 1024 * 1024 + 3;
    const payload = "A".repeat(Math.ceil((decoded * 4) / 3));
    const res = await routes.tutorial.POST(
      post(
        "/api/generate-tutorial",
        { ...tutorialBody, imageDataUrl: `data:image/png;base64,${payload}` },
        TOKEN_A,
      ),
    );
    assert.equal(res.status, 413);
    assert.equal((await res.json()).code, "ERR_IMAGE_TOO_LARGE");
    assert.equal(openaiCalls, 0);
    assert.equal(quotaStore.state.get("user-a"), undefined);
  });

  it("rejects an oversized Content-Length before parsing and cancels the stream", async () => {
    let pulls = 0;
    let cancelled = false;
    const res = await routes.tutorial.POST(
      streamPost("/api/generate-tutorial", {
        token: TOKEN_A,
        chunks: [new TextEncoder().encode(JSON.stringify(tutorialBody))],
        contentLength: String(TUTORIAL_REQUEST_MAX_BYTES + 1),
        repeat: new Uint8Array(1024),
        onPull: () => {
          pulls += 1;
        },
        onCancel: () => {
          cancelled = true;
        },
      }),
    );
    assert.equal(res.status, 413);
    assert.equal((await res.json()).code, "ERR_BODY_TOO_LARGE");
    assert.equal(cancelled, true);
    assert.ok(pulls <= 2);
    assert.equal(openaiCalls, 0);
    assert.equal(quotaStore.state.get("user-a"), undefined);
  });

  it("rejects a chunked body over 14 MiB and cancels it", async () => {
    let cancelled = false;
    const res = await routes.tutorial.POST(
      streamPost("/api/generate-tutorial", {
        token: TOKEN_A,
        chunks: [new Uint8Array(TUTORIAL_REQUEST_MAX_BYTES + 1).fill(0x78)],
        repeat: new Uint8Array(1024),
        onCancel: () => {
          cancelled = true;
        },
      }),
    );
    assert.equal(res.status, 413);
    assert.equal((await res.json()).code, "ERR_BODY_TOO_LARGE");
    assert.equal(cancelled, true);
    assert.equal(openaiCalls, 0);
  });

  it("counts bytes when Content-Length underreports a tutorial body", async () => {
    let cancelled = false;
    const res = await routes.tutorial.POST(
      streamPost("/api/generate-tutorial", {
        token: TOKEN_A,
        chunks: [new Uint8Array(TUTORIAL_REQUEST_MAX_BYTES + 1).fill(0x78)],
        contentLength: "8",
        repeat: new Uint8Array(1024),
        onCancel: () => {
          cancelled = true;
        },
      }),
    );
    assert.equal(res.status, 413);
    assert.equal((await res.json()).code, "ERR_BODY_TOO_LARGE");
    assert.equal(cancelled, true);
    assert.equal(openaiCalls, 0);
  });

  it("accepts a valid tutorial body at exactly 14 MiB", async () => {
    tutorialOutput = validTutorial();
    const res = await routes.tutorial.POST(
      postRaw(
        "/api/generate-tutorial",
        jsonOfByteLength(tutorialBody, TUTORIAL_REQUEST_MAX_BYTES),
        TOKEN_A,
      ),
    );
    assert.equal(res.status, 200);
    assert.equal(openaiCalls, 1);
  });

  it("returns 400 for malformed tutorial JSON without calling OpenAI", async () => {
    const res = await routes.tutorial.POST(postRaw("/api/generate-tutorial", "{", TOKEN_A));
    assert.equal(res.status, 400);
    assert.equal((await res.json()).code, "ERR_INVALID_REQUEST");
    assert.equal(openaiCalls, 0);
  });

  it("uses the selected medium and level curriculum in a single request and preserves teaching", async () => {
    const fixture = validTutorial();
    fixture.steps[2].instruction = "Lay vine charcoal across the bowl's shadow.\nKeep the rim light.";
    fixture.steps[2].technique = "Use the side of the stick at light pressure.";
    tutorialOutput = fixture;
    const res = await routes.tutorial.POST(post("/api/generate-tutorial", {...tutorialBody, medium:"charcoal", skillLevel:"advanced"}, TOKEN_A));
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.tutorial.difficulty, "advanced");
    assert.equal(json.tutorial.steps[2].instruction, fixture.steps[2].instruction);
    assert.equal(json.tutorial.estimatedMinutes, 30);
    assert.match(JSON.stringify(tutorialModelInput), /vine charcoal/i);
    assert.match(JSON.stringify(tutorialModelInput), /discriminating observation/);
    assert.equal(openaiCalls, 1);
  });

  it("rejects a blank essential stage without another provider request", async () => {
    const fixture = validTutorial();
    fixture.steps[3].checkpoint = " ";
    tutorialOutput = fixture;
    const res = await routes.tutorial.POST(post("/api/generate-tutorial", tutorialBody, TOKEN_A));
    assert.equal(res.status, 502);
    assert.equal((await res.json()).code, "ERR_TUTORIAL_INCOMPLETE");
    assert.equal(openaiCalls, 1);
    assert.deepEqual(quotaStore.state.get("user-a")?.inflight, {});
  });

  it("lets an authorized request reach the handler and releases its slot", async () => {
    tutorialOutput = validTutorial();
    const res = await routes.tutorial.POST(post("/api/generate-tutorial", tutorialBody, TOKEN_A));
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.tutorial.title, "Test lesson");
    assert.equal(openaiCalls, 1);
    const usage = quotaStore.state.get("user-a");
    assert.equal(usage?.counts.tutorial, 1);
    assert.deepEqual(usage?.inflight, {});
  });
});

describe("POST /api/generate-stage-images", () => {
  const ownRef = storageUrl("users/user-a/projects/p1/reference.jpg");

  it("returns 401 for an anonymous request", async () => {
    const res = await routes.stages.POST(
      post("/api/generate-stage-images", { medium: "watercolor", tutorial: validTutorial(), referenceImageUrl: ownRef }),
    );
    assert.equal(res.status, 401);
  });

  it("returns 401 for an invalid token", async () => {
    const res = await routes.stages.POST(
      post(
        "/api/generate-stage-images",
        { medium: "watercolor", tutorial: validTutorial(), referenceImageUrl: ownRef },
        "forged.token.value",
      ),
    );
    assert.equal(res.status, 401);
  });

  it("returns 403 when referencing another user's image", async () => {
    const res = await routes.stages.POST(
      post(
        "/api/generate-stage-images",
        { medium: "watercolor", tutorial: validTutorial(), referenceImageUrl: ownRef },
        TOKEN_B,
      ),
    );
    assert.equal(res.status, 403);
    assert.equal((await res.json()).code, "ERR_FORBIDDEN_RESOURCE");
  });

  for (const [label, field, url] of [
    ["metadata endpoint", "referenceImageUrl", "http://169.254.169.254/computeMetadata/v1/"],
    ["internal host", "masterImageUrl", "https://metadata.google.internal/x"],
    ["external host", "precedingImageUrl", "https://evil.example.com/users/user-a/projects/p1/x.png"],
  ] as const) {
    it(`returns 400 for an unsafe ${label} URL`, async () => {
      let fetched = false;
      globalThis.fetch = (async () => {
        fetched = true;
        return new Response(null);
      }) as typeof fetch;
      const res = await routes.stages.POST(
        post(
          "/api/generate-stage-images",
          { medium: "watercolor", tutorial: validTutorial(), [field]: url },
          TOKEN_A,
        ),
      );
      assert.equal(res.status, 400);
      assert.equal((await res.json()).code, "ERR_UNSAFE_IMAGE_URL");
      assert.equal(fetched, false);
    });
  }

  it("rejects an oversized Content-Length before parsing a stage body", async () => {
    let pulls = 0;
    let cancelled = false;
    const res = await routes.stages.POST(
      streamPost("/api/generate-stage-images", {
        token: TOKEN_A,
        chunks: [new TextEncoder().encode(JSON.stringify({ medium: "watercolor", tutorial: validTutorial() }))],
        contentLength: String(STAGE_REQUEST_MAX_BYTES + 1),
        repeat: new Uint8Array(1024),
        onPull: () => {
          pulls += 1;
        },
        onCancel: () => {
          cancelled = true;
        },
      }),
    );
    assert.equal(res.status, 413);
    assert.equal((await res.json()).code, "ERR_BODY_TOO_LARGE");
    assert.equal(cancelled, true);
    assert.ok(pulls <= 2);
    assert.equal(openaiCalls, 0);
  });

  it("rejects a chunked stage body over 1 MiB and cancels it", async () => {
    let cancelled = false;
    const res = await routes.stages.POST(
      streamPost("/api/generate-stage-images", {
        token: TOKEN_A,
        chunks: [new Uint8Array(STAGE_REQUEST_MAX_BYTES + 1).fill(0x78)],
        repeat: new Uint8Array(1024),
        onCancel: () => {
          cancelled = true;
        },
      }),
    );
    assert.equal(res.status, 413);
    assert.equal((await res.json()).code, "ERR_BODY_TOO_LARGE");
    assert.equal(cancelled, true);
    assert.equal(openaiCalls, 0);
  });

  it("rejects a chunked stage body over 1 MiB when Content-Length underreports it", async () => {
    let cancelled = false;
    const res = await routes.stages.POST(
      streamPost("/api/generate-stage-images", {
        token: TOKEN_A,
        chunks: [new Uint8Array(STAGE_REQUEST_MAX_BYTES + 1).fill(0x78)],
        contentLength: "8",
        repeat: new Uint8Array(1024),
        onCancel: () => {
          cancelled = true;
        },
      }),
    );
    assert.equal(res.status, 413);
    assert.equal((await res.json()).code, "ERR_BODY_TOO_LARGE");
    assert.equal(cancelled, true);
    assert.equal(openaiCalls, 0);
  });

  it("accepts a valid stage body at exactly 1 MiB", async () => {
    const res = await routes.stages.POST(
      postRaw(
        "/api/generate-stage-images",
        jsonOfByteLength(
          { medium: "watercolor", tutorial: validTutorial(), mode: "master", referenceImageUrl: ownRef },
          STAGE_REQUEST_MAX_BYTES,
        ),
        TOKEN_A,
      ),
    );
    assert.equal(res.status, 503);
    assert.equal((await res.json()).code, "ERR_IMAGE_SERVICE_UNAVAILABLE");
    assert.equal(openaiCalls, 0);
  });

  it("returns 400 for malformed stage JSON without calling OpenAI", async () => {
    const res = await routes.stages.POST(postRaw("/api/generate-stage-images", "{", TOKEN_A));
    assert.equal(res.status, 400);
    assert.equal((await res.json()).code, "ERR_INVALID_REQUEST");
    assert.equal(openaiCalls, 0);
  });

  it("lets an authorized request reach the handler without paid generation", async () => {
    const res = await routes.stages.POST(
      post(
        "/api/generate-stage-images",
        { medium: "watercolor", tutorial: validTutorial(), mode: "master", referenceImageUrl: ownRef },
        TOKEN_A,
      ),
    );
    assert.equal(res.status, 503);
    assert.equal((await res.json()).code, "ERR_IMAGE_SERVICE_UNAVAILABLE");
    assert.equal(openaiCalls, 0);
    assert.equal(quotaStore.state.get("user-a"), undefined);
  });
});

describe("GET /api/image-proxy", () => {
  const own = storageUrl("users/user-a/projects/p1/stages/s1.png");
  const proxied = (url: string) => `/api/image-proxy?url=${encodeURIComponent(url)}`;

  it("returns 401 for an anonymous request", async () => {
    const res = await routes.proxy.GET(get(proxied(own)));
    assert.equal(res.status, 401);
  });

  it("returns 401 for an invalid token", async () => {
    const res = await routes.proxy.GET(get(proxied(own), "forged.token.value"));
    assert.equal(res.status, 401);
  });

  it("returns 403 for another user's image", async () => {
    const res = await routes.proxy.GET(get(proxied(own), TOKEN_B));
    assert.equal(res.status, 403);
  });

  it("returns 400 for arbitrary or internal URLs without fetching", async () => {
    let fetched = false;
    globalThis.fetch = (async () => {
      fetched = true;
      return new Response(null);
    }) as typeof fetch;
    for (const url of [
      "http://169.254.169.254/computeMetadata/v1/",
      "https://127.0.0.1/",
      "https://example.com/image.png",
      "file:///etc/passwd",
    ]) {
      const res = await routes.proxy.GET(get(proxied(url), TOKEN_A));
      assert.equal(res.status, 400, url);
    }
    assert.equal(fetched, false);
  });

  it("rejects an upstream redirect instead of following it", async () => {
    globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
      assert.equal(init?.redirect, "manual");
      return new Response(null, {
        status: 302,
        headers: { location: "http://169.254.169.254/computeMetadata/v1/" },
      });
    }) as typeof fetch;
    const res = await routes.proxy.GET(get(proxied(own), TOKEN_A));
    assert.equal(res.status, 400);
  });

  it("serves the owner's image with private, nosniff headers", async () => {
    globalThis.fetch = (async () =>
      new Response(new Uint8Array([137, 80, 78, 71]), {
        headers: { "content-type": "image/png" },
      })) as typeof fetch;
    const res = await routes.proxy.GET(get(proxied(own), TOKEN_A));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal((await res.arrayBuffer()).byteLength, 4);
  });
});

describe("master image generation with a simulated provider (no paid calls)", () => {
  const reference = storageUrl("users/user-a/projects/p1/reference.jpg");
  function request(signal?: AbortSignal) {
    return new NextRequest("http://localhost/api/generate-stage-images", {
      method: "POST",
      headers: { authorization: `Bearer ${TOKEN_A}`, "content-type": "application/json" },
      body: JSON.stringify({ medium: "watercolor", tutorial: validTutorial(), mode: "master", referenceImageUrl: reference, masterWebp: true }),
      signal,
    });
  }

  async function fakeProvider(edit: (signal: AbortSignal) => Promise<unknown>) {
    const sharp = (await import("sharp")).default;
    const png = await sharp({ create: { width: 32, height: 24, channels: 3, background: "#eeddbb" } }).png().toBuffer();
    globalThis.fetch = (async () => new Response(new Uint8Array(png), { headers: { "content-type": "image/png" } })) as typeof fetch;
    const client = {
      withOptions() { return client; },
      images: { edit: async (params: Record<string, unknown>, opts: { signal: AbortSignal }) => {
        assert.equal(params.model, "gpt-image-2.6-flare");
        assert.equal(params.input_fidelity, undefined);
        openaiCalls++;
        const result = await edit(opts.signal);
        return result ?? { data: [{ b64_json: png.toString("base64") }] };
      } },
      chat: { completions: { create: async (params: Record<string, unknown>) => {
        assert.equal(params.model, "gpt-6-luna");
        assert.equal(params.reasoning_effort, "none");
        return { choices: [{ message: { content: JSON.stringify({
          verdict: "accept", severity: "pass", reasons: [],
          checks: { crop: "pass", aspectRatio: "pass", subjectCount: "pass", subjectPlacement: "pass", perspective: "pass", horizon: "pass", embeddedText: "pass" },
          horizonApplicability: "not_applicable",
        }) } }] };
      } } },
    };
    setSecurityDepsForTesting({
      verifyIdToken: async () => ({ uid: "user-a" }),
      quotaStore,
      openai: () => client as unknown as OpenAI,
    });
    process.env.ENABLE_STAGE_IMAGE_GEN = "true";
  }
  afterEach(() => { process.env.ENABLE_STAGE_IMAGE_GEN = "false"; });

  it("returns an encoded WebP, measured component timings and releases quota", async () => {
    await fakeProvider(async () => { await new Promise(resolve => setTimeout(resolve, 35)); });
    const res = await routes.stages.POST(request());
    const json = await res.json();
    assert.equal(res.status, 200);
    assert.equal(json.generated, true);
    assert.equal(json.masterValidated, true);
    assert.equal(json.imageModel, "gpt-image-2.6-flare");
    assert.match(json.master.dataUrl, /^data:image\/webp;base64,/);
    assert.ok(json.timing.editMs >= 30);
    assert.ok(json.timing.totalMs >= json.timing.editMs);
    assert.equal(json.timing.attempts, 1);
    assert.equal(openaiCalls, 1);
    assert.deepEqual(quotaStore.state.get("user-a")?.inflight, {});
    console.info("mock master timing (ms)", json.timing);
  });

  it("distinguishes provider rate limiting from the studio quota without immediate repeat edits", async () => {
    await fakeProvider(async () => { throw Object.assign(new Error("provider limited"), { status: 429 }); });
    const res = await routes.stages.POST(request());
    assert.equal(res.status, 429);
    assert.equal((await res.json()).code, "ERR_IMAGE_SERVICE_LIMIT");
    assert.equal(openaiCalls, 1);
    assert.deepEqual(quotaStore.state.get("user-a")?.inflight, {});
  });

  it("reports rejected provider configuration safely without exposing raw provider details", async () => {
    await fakeProvider(async () => { throw Object.assign(new Error("secret-provider-message"), { status: 401 }); });
    const res = await routes.stages.POST(request());
    const body = await res.json();
    assert.equal(res.status, 503);
    assert.equal(body.code, "ERR_IMAGE_SERVICE_UNAVAILABLE");
    assert.equal(body.retryable, false);
    assert.doesNotMatch(JSON.stringify(body), /secret-provider-message/);
    assert.equal(openaiCalls, 1);
    assert.deepEqual(quotaStore.state.get("user-a")?.inflight, {});
  });

  it("propagates browser cancellation, returns a timeout, and frees quota", async () => {
    const abort = new AbortController();
    await fakeProvider(signal => new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      setTimeout(() => abort.abort(), 20);
    }));
    const res = await routes.stages.POST(request(abort.signal));
    assert.equal(res.status, 504);
    assert.equal((await res.json()).code, "ERR_MASTER_TIMEOUT");
    assert.equal(openaiCalls, 1);
    assert.deepEqual(quotaStore.state.get("user-a")?.inflight, {});
  });
});
