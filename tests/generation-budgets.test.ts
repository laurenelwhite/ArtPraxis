import assert from "node:assert/strict";
import { test } from "node:test";
import { GENERATION_BUDGETS as b, remainingBudgetMs, hasTimeForAnotherEdit, withTimeout, OperationTimeoutError } from "../src/lib/generation-budgets";
import { fetchStorageImage } from "../src/lib/server/safe-image-fetch";
import { stagesNeedGeneration, findGeneratingStage } from "../src/lib/lesson-ui-state";
import type { StageImageRecord } from "../src/lib/progression";

test("the complete master route deadline precedes the client and server quota deadlines", () => {
  assert.ok(b.masterEditMs + b.masterValidationMs + b.referenceFetchMs <= b.masterServerMs);
  assert.ok(b.masterServerMs < b.masterClientMs);
  assert.ok(b.masterClientMs < b.masterQuotaLeaseMs);
  assert.ok(b.leaseRenewMs < b.leaseMs / 2);
});
test("retry budget measures remaining wall clock, not just model time", () => {
  assert.equal(remainingBudgetMs(100, 165_000, 160_100), 5_000);
  assert.equal(hasTimeForAnotherEdit(5_000), false);
  assert.equal(hasTimeForAnotherEdit(70_000), true);
});
test("cancellable SDK timeout settles and cancels stalled work", async () => {
  let cancelled = false;
  await assert.rejects(withTimeout(new Promise(() => {}), 10, "save timed out", () => { cancelled = true; }), OperationTimeoutError);
  assert.equal(cancelled, true);
  assert.equal(await withTimeout(Promise.resolve("saved"), 100, "should not time out"), "saved");
});
test("oversized streamed image is rejected before full download even without Content-Length", async () => {
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) { controller.enqueue(new Uint8Array(8)); },
    cancel() { cancelled = true; },
  });
  await assert.rejects(fetchStorageImage("https://firebasestorage.googleapis.com/v0/b/test/o/test", {
    maxBytes: 10,
    fetchImpl: (async () => new Response(stream, { headers: { "content-type": "image/png" } })) as typeof fetch,
  }), /too large/i);
  assert.equal(cancelled, true);
});
test("failed stage images are terminal until the learner retries them", () => {
  const ids = ["pencil-sketch", "value-study", "first-wash", "second-wash", "refinement", "finished"] as const;
  const stages = ids.map((stageId, index) => ({
    stageId, index, generationStatus: "failed", targetImageUrl: null,
    previewSource: null,
  })) as StageImageRecord[];
  assert.equal(stagesNeedGeneration(stages), false);
  assert.equal(findGeneratingStage(stages), null);
});

import { recoverAbandonedRegeneration } from "../src/lib/final-painting-regeneration";
test("abandoned regeneration becomes retryable but a live lease or saved candidate is preserved", () => {
  assert.equal(recoverAbandonedRegeneration("generating", {expiresAt: 90_000}, 0, 100_000), "error");
  assert.equal(recoverAbandonedRegeneration("generating", {expiresAt: 190_000}, 0, 100_000), "generating");
  assert.equal(recoverAbandonedRegeneration("candidateReady", null, 0, 100_000), "candidateReady");
  assert.equal(recoverAbandonedRegeneration("queued", null, 0, 100_000), "queued");
});

test("tutorial route, browser and quota deadlines are coordinated", () => {
  assert.ok(b.tutorialProviderMs < b.tutorialServerMs);
  assert.ok(b.tutorialServerMs < b.tutorialClientMs);
  assert.ok(b.tutorialClientMs < b.tutorialQuotaLeaseMs);
});
