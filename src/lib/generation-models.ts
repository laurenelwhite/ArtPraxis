/** Reviewed API model choices. Keep these aligned with App Hosting and the provider allowlist. */
export const DEFAULT_TUTORIAL_MODEL = "gpt-6.1-terra";
export const DEFAULT_IMAGE_MODEL = "gpt-image-2.6-flare";
export const DEFAULT_VISION_MODEL = "gpt-6-luna";

/** Known retired aliases/snapshots, and the validator scheduled to retire next month. */
export function resolveGenerationModel(kind: "tutorial" | "image" | "vision", configured?: string): string {
  const model = configured?.trim();
  const fallback = kind === "tutorial" ? DEFAULT_TUTORIAL_MODEL : kind === "image" ? DEFAULT_IMAGE_MODEL : DEFAULT_VISION_MODEL;
  if (!model) return fallback;
  if (kind === "tutorial" && /^gpt-5-mini(?:-2025-08-07)?$/.test(model)) return fallback;
  if (kind === "image" && /^gpt-image-1\.5(?:-2025-12-16)?$/.test(model)) return fallback;
  if (kind === "vision" && /^gpt-4o-mini(?:-2024-07-18)?$/.test(model)) return fallback;
  return model;
}

/** GPT-Image-2.x handles fidelity internally. Only explicitly supported old models accept the parameter. */
export function supportsImageInputFidelity(model: string): boolean {
  return /^gpt-image-1(?:\.5)?(?:-\d{4}-\d{2}-\d{2})?$/.test(model.trim().toLowerCase());
}

export function isGpt6Model(model: string): boolean {
  return /^gpt-6(?:[.-]|$)/.test(model);
}
