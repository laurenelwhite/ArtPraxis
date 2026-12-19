import type { Medium } from "@/lib/tutorial-schema";
import type { StageId, StageImageRecord } from "@/lib/progression";

export const MATERIAL_PREVIEW_VERSION = 2;
export function needsMaterialPreviewUpgrade(stage: StageImageRecord): boolean {
  return stage.stageId !== "finished" && stage.fallback === true &&
    stage.generationStatus === "ready" && Boolean(stage.targetImageUrl) &&
    stage.previewVersion !== MATERIAL_PREVIEW_VERSION;
}

export type PreviewFocus = { width: number; height: number; box: { x: number; y: number; width: number; height: number } };
function regionWeight(i: number, focus?: PreviewFocus): number {
  if (!focus || !focus.width || !focus.height) return 1;
  const { box, width, height } = focus;
  if (![box.x, box.y, box.width, box.height].every(Number.isFinite) || box.width <= 0 || box.height <= 0) return 1;
  const x = (i / 4 % width) / width * 100, y = Math.floor(i / 4 / width) / height * 100;
  const outside = Math.max(0, box.x - x, x - box.x - box.width, box.y - y, y - box.y - box.height);
  return .24 + .76 * (1 - smooth(outside / 12));
}
const lum = (r: number, g: number, b: number) => .299 * r + .587 * g + .114 * b;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const gray = (medium: Medium) => medium === "charcoal" || medium === "pencil" || medium === "pen";
const supports: Record<Medium, readonly [number, number, number]> = {
  watercolor: [252, 250, 245],
  acrylic: [244, 241, 232],
  oil: [220, 203, 178],
  pastel: [219, 211, 193],
  charcoal: [249, 249, 249],
  pencil: [249, 249, 249],
  pen: [249, 249, 249],
};

/**
 * Composition-locked approximations only, not independently painted plates.
 * Early sources have reduced spatial bandwidth. Pigment coverage is selected
 * by broad tonal family, instead of lowering opacity uniformly across a finish.
 */
export function previewResolution(stage: StageId): number {
  switch (stage) {
    case "pencil-sketch": return 260;
    case "value-study": return 72;
    case "first-wash": return 96;
    case "second-wash": return 210;
    case "refinement": return 640;
    case "finished": return 1600;
  }
}

/** A medium-dependent layer applied to corresponding broad source and preceding pixels. */
export function applyMaterialStage(
  foundation: Uint8ClampedArray,
  source: Uint8ClampedArray,
  medium: Medium,
  stage: "value-study" | "first-wash" | "second-wash" | "refinement",
  focus?: PreviewFocus,
): void {
  if (foundation.length !== source.length || foundation.length % 4 !== 0) {
    throw new Error("Stage and master pixels must align.");
  }
  const paper = supports[medium];
  for (let i = 0; i < source.length; i += 4) {
    const v = lum(source[i], source[i+1], source[i+2]);
    const darkness = 1 - v / 255;
    const chroma = (Math.max(source[i], source[i+1], source[i+2]) - Math.min(source[i], source[i+1], source[i+2])) / 255;
    const previous = lum(foundation[i], foundation[i+1], foundation[i+2]);
    const line = Math.max(0, 220 - previous) * .13;
    const region = stage === "value-study" ? 1 : regionWeight(i, focus);
    for (let c = 0; c < 3; c++) {
      const target = gray(medium) ? v : source[i+c];
      const neutralPaper = gray(medium) ? 249 : paper[c];
      let next: number;
      if (stage === "value-study") {
        // Smooth broad masses and leave highlights; no hard posterized bands.
        const group = smooth((darkness - .12) / .66);
        const shade = 72 * group;
        const earth = medium === "oil" ? [0, 4, 10][c] : 0;
        next = neutralPaper - shade - earth - line;
      } else if (stage === "first-wash") {
        if (medium === "watercolor") {
          // Delay deepest shadow families; keep pale highlights genuinely open.
          // This preserves localized untouched areas instead of a faded master.
          const coverage = .55 * smooth((darkness + chroma * .24 - .035) / .3) *
            (1 - .85 * smooth((darkness - .48) / .4));
          next = neutralPaper + (target - neutralPaper) * coverage - line;
        } else if (medium === "oil") {
          // Earth-value imprimatura: thin darker shadow masses, exposed toned lights.
          next = neutralPaper - 98 * smooth((darkness - .08) / .78) * [1, 1.13, 1.28][c] - line;
        } else if (gray(medium)) {
          next = neutralPaper - 112 * smooth((darkness - .14) / .7) - line;
        } else if (medium === "acrylic") {
          const coverage = .86 * smooth((darkness + chroma * .35 - .045) / .36);
          const mixed = (target * .8 + v * .2);
          next = neutralPaper + (mixed - neutralPaper) * coverage - line;
        } else {
          // Pastel: restrained initial pigment with a visible toned ground.
          const coverage = .60 * smooth((darkness + chroma * .42 - .04) / .52);
          next = neutralPaper + (target - neutralPaper) * coverage - line;
        }
      } else if (stage === "second-wash") {
        // Stronger passes address the shadow/midtone families rather than repainting every pixel.
        const weight = medium === "watercolor"
          ? .70 * smooth((darkness + chroma * .23 - .09) / .48)
          : .72 * smooth((darkness + chroma * .35 - .025) / .30) + .12;
        const mixed = gray(medium) ? Math.max(28, v) : target;
        next = foundation[i+c] + (mixed - foundation[i+c]) * clamp(weight);
      } else {
        // Deeper accents retain earlier quieter areas. Late plate still lacks
        // the finished master’s full spatial detail and contrast.
        const weight = .48 + .34 * smooth((darkness + chroma * .24 - .25) / .55);
        next = foundation[i+c] + (target - foundation[i+c]) * weight;
      }
      foundation[i+c] = foundation[i+c] + (next - foundation[i+c]) * region;
    }
    foundation[i+3] = 255;
  }
}
