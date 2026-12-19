import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { NextRequest, NextResponse } from "next/server";
// Zod 4 ships a supported v3-compat entry point. OpenAI's structured-output
// helper consumes v3-compatible schemas while the patched package removes the
// vulnerable v3 runtime from the dependency tree.
import { z } from "zod/v3";
import { mediumSchema, tutorialSchema, normalizeTutorial } from "@/lib/tutorial-schema";
import {
  approximateIncomingImageBytes,
  parseTutorialImageDetail,
  resolveTutorialModel,
  tutorialUploadExceedsLimit,
} from "@/lib/tutorial-generation-config";
import { materialStageDirective, skillFinish } from "@/lib/artistic-profile";
import { STAGE_ORDER } from "@/lib/stage-image-prompts";
import { buildStudioTeachingPrompt, CURRICULUM_VERSION } from "@/lib/studio-curriculum";
import { alignGeneratedTeaching, reviewTeaching } from "@/lib/tutorial-teaching-review";
import { GENERATION_BUDGETS, remainingBudgetMs } from "@/lib/generation-budgets";
import { isGpt6Model } from "@/lib/generation-models";
import { ApiError, apiErrorJson, safeErrorDetails } from "@/lib/server/api-errors";
import { authenticateRequest } from "@/lib/server/api-auth";
import {
  isJsonObject,
  readJsonWithByteLimit,
  TUTORIAL_REQUEST_MAX_BYTES,
} from "@/lib/server/read-json-body";
import { tutorialModelConfigured } from "@/lib/server/generation-availability";
import { quotaConfigFromEnv, type Reservation } from "@/lib/server/generation-quota";
import { getSecurityDeps } from "@/lib/server/security-deps";

export const runtime = "nodejs";
export const maxDuration = 120;

function jsonByteLength(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value), "utf8");
}

export async function POST(request: NextRequest) {
  const requestStartedAt = Date.now();
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(GENERATION_BUDGETS.tutorialServerMs)]);
  let requestParseMs = 0;
  let modelRequestMs = 0;
  let normalizationMs = 0;
  let incomingImageDataUrlChars = 0;
  let approximateIncomingImageBytesEst = 0;
  let medium: string | null = null;
  let skillLevel: string | null = null;
  let reservation: Reservation | null = null;
  const model = resolveTutorialModel();
  const imageDetail = parseTutorialImageDetail(process.env.OPENAI_TUTORIAL_IMAGE_DETAIL);

  const logTiming = (extra: Record<string, unknown>) => {
    console.warn(JSON.stringify({
      scope: "generate-tutorial",
      event: "tutorial_generation_timing",
      requestParseMs,
      incomingImageDataUrlChars,
      approximateIncomingImageBytes: approximateIncomingImageBytesEst,
      modelRequestMs,
      normalizationMs,
      totalMs: Date.now() - requestStartedAt,
      model,
      imageDetail,
      medium,
      skillLevel,
      ...extra,
      t: Date.now(),
    }));
  };

  try {
    const user = await authenticateRequest(request);

    if (!tutorialModelConfigured()) {
      return NextResponse.json(
        { error: "Lesson writing is unavailable right now." },
        { status: 500 },
      );
    }

    const parseStarted = Date.now();
    const parsed = await readJsonWithByteLimit(request, TUTORIAL_REQUEST_MAX_BYTES);
    if (!isJsonObject(parsed)) {
      throw new ApiError(400, "ERR_INVALID_REQUEST", "Request body must be a JSON object.");
    }
    const body = parsed;
    const selectedMedium = mediumSchema.parse(body.medium);
    const selectedLevel = z.enum(["beginner", "intermediate", "advanced"]).parse(body.skillLevel || "beginner");
    medium = selectedMedium;
    skillLevel = selectedLevel;
    const imageDataUrl = z.string().parse(body.imageDataUrl);
    requestParseMs = Date.now() - parseStarted;

    if (!imageDataUrl.startsWith("data:image/")) {
      logTiming({ success: false, reason: "invalid_image" });
      return NextResponse.json({ error: "A valid image is required." }, { status: 400 });
    }

    const imageSize = approximateIncomingImageBytes(imageDataUrl);
    incomingImageDataUrlChars = imageSize.incomingImageDataUrlChars;
    approximateIncomingImageBytesEst = imageSize.approximateIncomingImageBytes;
    if (tutorialUploadExceedsLimit(imageDataUrl)) {
      logTiming({ success: false, reason: "image_too_large" });
      throw new ApiError(413, "ERR_IMAGE_TOO_LARGE", "Keep the reference under 10 MB.");
    }

    const deps = getSecurityDeps();
    const quota = quotaConfigFromEnv();
    quota.leaseMs = GENERATION_BUDGETS.tutorialQuotaLeaseMs;
    reservation = await deps.quotaStore.reserve(user.uid, "tutorial", quota);

    const modelStarted = Date.now();
    const providerBudget = Math.min(GENERATION_BUDGETS.tutorialProviderMs, remainingBudgetMs(requestStartedAt, GENERATION_BUDGETS.tutorialServerMs));
    if (providerBudget < 1000 || signal.aborted) throw new ApiError(504, "ERR_TUTORIAL_TIMEOUT", "Writing your lesson took too long. Try creating it again.");
    const response = await deps.openai().responses.parse({
      model,
      ...(isGpt6Model(model) ? { reasoning: { effort: "none" as const } } : {}),
      max_output_tokens: 6500,
      input: [
        {
          role: "system",
          content: [{
            type: "input_text",
            text: buildStudioTeachingPrompt(selectedMedium, selectedLevel)
          }]
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: [
                `Create a ${skillLevel} ${medium} lesson with exactly six ordered steps: construction, values, initial pass, development, refinement, finishing. Match each step to its medium and the reference.`,
                "Physical stage criteria: " + STAGE_ORDER.map(id => materialStageDirective(selectedMedium, id)).join(" | "),
                skillFinish(selectedLevel),
                "Write exactly six steps. Ensure every instruction teaches specific visible passages, matches its stage image and provides a practical check and correction.",
              ].join(" ")
            },
            { type: "input_image", image_url: imageDataUrl, detail: imageDetail }
          ]
        }
      ],
      text: { format: zodTextFormat(tutorialSchema.extend({ steps: tutorialSchema.shape.steps.length(6) }), "artpraxis_visual_tutorial") }
    }, { timeout: providerBudget, signal, maxRetries: 0 });
    modelRequestMs = Date.now() - modelStarted;

    if (!response.output_parsed) {
      logTiming({ success: false, reason: "empty_parse" });
      return NextResponse.json({ error: "The model did not return a tutorial." }, { status: 502 });
    }

    const normalizeStarted = Date.now();
    const parsedTutorial = normalizeTutorial(response.output_parsed);
    const teachingFlags = reviewTeaching(parsedTutorial);
    const tutorial = alignGeneratedTeaching(parsedTutorial, selectedLevel);
    if (tutorial.steps.length !== 6 || teachingFlags.some(flag => flag.startsWith("blank_"))) {
      throw new ApiError(502, "ERR_TUTORIAL_INCOMPLETE", "The lesson did not contain complete stage instruction. Please try again.");
    }
    normalizationMs = Date.now() - normalizeStarted;

    const tutorialTiming = {
      requestParseMs,
      incomingImageDataUrlChars,
      approximateIncomingImageBytes: approximateIncomingImageBytesEst,
      modelRequestMs,
      normalizationMs,
      totalMs: Date.now() - requestStartedAt,
      model,
      imageDetail,
      medium,
      skillLevel,
      stepCount: tutorial.steps.length,
      paletteCount: tutorial.palette.length,
      materialCount: tutorial.materials.length,
      responseJsonBytes: jsonByteLength(tutorial),
    };

    logTiming({
      success: true,
      curriculumVersion: CURRICULUM_VERSION,
      teachingFlags,
      stepCount: tutorialTiming.stepCount,
      paletteCount: tutorialTiming.paletteCount,
      materialCount: tutorialTiming.materialCount,
      responseJsonBytes: tutorialTiming.responseJsonBytes,
    });

    return NextResponse.json({ tutorial, tutorialTiming });
  } catch (error) {
    logTiming({
      success: false,
      reason: error instanceof Error ? error.name : "unknown",
    });
    if (error instanceof ApiError) {
      return apiErrorJson(error);
    }

    console.error(JSON.stringify({ event: "tutorial_generation_failed", model, ...safeErrorDetails(error) }));

    if (signal.aborted || error instanceof OpenAI.APIConnectionTimeoutError) {
      return NextResponse.json(
        { error: "Writing your lesson took too long. Try creating it again." },
        { status: 504 },
      );
    }

    if (error instanceof OpenAI.APIError) {
      if (error.code === "model_not_found" || [401, 403, 404].includes(error.status ?? 0)) {
        return apiErrorJson(new ApiError(503, "ERR_TUTORIAL_SERVICE_UNAVAILABLE", "Lesson writing is temporarily unavailable. Your reference is saved if its upload finished. Please try later."));
      }
      return NextResponse.json(
        { error: error.code === "insufficient_quota"
            ? "Lesson creation is temporarily unavailable. Please try again later."
            : "The art analysis service could not complete this request." },
        { status: error.status || 500 }
      );
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "The tutorial request contained invalid information." }, { status: 400 });
    }

    return NextResponse.json({ error: "Could not create the lesson. Please try again." }, { status: 500 });
  } finally {
    await reservation?.release();
  }
}
