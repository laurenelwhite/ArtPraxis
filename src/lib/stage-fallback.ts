"use client";

import type { StageId } from "@/lib/progression";
import { applyMaterialStage, previewResolution } from "@/lib/material-stage-preview";
import type { Medium, Tutorial } from "@/lib/tutorial-schema";
import { authorizedFetch } from "@/lib/authorized-fetch";

// ============================================================================
// Deterministic, composition-safe stage fallbacks.
//
// When AI generation cannot be validated, derive a stage-appropriate image via
// canvas transforms. Stages after Sketch prefer building from the PRECEDING
// stage (visible construction history) while borrowing pale color/value from
// the master — never a photographic edge filter or a mere lighten of the finish.
// ============================================================================

export async function toDataUrl(src: string): Promise<string> {
  if (src.startsWith("data:")) return src;

  async function fetchImage(url: string, viaProxy = false): Promise<Blob> {
    const signal = AbortSignal.timeout(viaProxy ? 25_000 : 10_000);
    const response = viaProxy ? await authorizedFetch(url, { signal }) : await fetch(url, { signal });

    if (!response.ok) {
      throw new Error(
        `Could not load an image for a stage preview (${response.status}).`,
      );
    }

    const blob = await response.blob();

    if (!blob.type.startsWith("image/")) {
      throw new Error("Stage preview source did not return an image.");
    }

    return blob;
  }

  let blob: Blob;

  try {
    blob = await fetchImage(src);
  } catch (directError) {
    const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(src)}`;

    try {
      blob = await fetchImage(proxyUrl, true);
    } catch (proxyError) {
      console.error("[stage-fallback] Image conversion failed", {
        directError: directError instanceof Error ? directError.name : "unknown",
        proxyError: proxyError instanceof Error ? proxyError.name : "unknown",
      });

      throw new Error("Could not load an image for a stage preview.");
    }
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not convert the stage preview image."));
      }
    };

    reader.onerror = () => {
      reject(new Error("Could not read the stage preview image."));
    };

    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the master image for a fallback."));
    if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
    img.src = src;
  });
}

function makeContext(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable for fallback rendering.");
  return { canvas, ctx };
}

const lum = (r: number, g: number, b: number): number => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * Contour-oriented sketch fallback — NOT a dense Sobel edge photo filter.
 * Keeps only strong structural edges as thin pale graphite on white paper.
 */
function pencilLines(d: Uint8ClampedArray, w: number, h: number): void {
  const gray = new Float32Array(w * h);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) gray[p] = lum(d[i], d[i + 1], d[i + 2]);
  const at = (x: number, y: number) => gray[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];

  // Box-blur gray to suppress bark/leaf/micro texture before edges.
  const blur = new Float32Array(w * h);
  const r = 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          sum += at(x + dx, y + dy);
          n++;
        }
      }
      blur[y * w + x] = sum / n;
    }
  }
  const bAt = (x: number, y: number) => blur[y * w + x];

  const magMap = new Float32Array(w * h);
  let magMax = 1;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const gx =
        -bAt(x - 1, y - 1) - 2 * bAt(x - 1, y) - bAt(x - 1, y + 1) +
        bAt(x + 1, y - 1) + 2 * bAt(x + 1, y) + bAt(x + 1, y + 1);
      const gy =
        -bAt(x - 1, y - 1) - 2 * bAt(x, y - 1) - bAt(x + 1, y - 1) +
        bAt(x - 1, y + 1) + 2 * bAt(x, y + 1) + bAt(x + 1, y + 1);
      const mag = Math.sqrt(gx * gx + gy * gy);
      magMap[y * w + x] = mag;
      if (mag > magMax) magMax = mag;
    }
  }

  // Keep only the strongest structural edges.
  const edgeThreshold = magMax * 0.38;
  // Legible graphite on paper — dark enough to read, not near-white.
  const maxLineDarkness = 95;
  const paper = 248; // lightly warm off-white (R=G=B here; warm tint applied below)
  const out = new Uint8ClampedArray(d.length);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let val = paper;
      const mag = magMap[y * w + x];
      if (mag > edgeThreshold) {
        // Thin: require local maximum along gradient-ish neighborhood.
        const nMag = magMap[y * w + Math.min(w - 1, x + 1)];
        const sMag = magMap[Math.min(h - 1, y + 1) * w + x];
        if (mag >= nMag * 0.92 && mag >= sMag * 0.92) {
          const strength = Math.min(1, (mag - edgeThreshold) / (magMax * 0.35));
          val = paper - strength * maxLineDarkness;
        }
      }
      // Slightly warm paper; cool-gray graphite lines.
      out[i] = Math.min(255, val + (val >= paper - 2 ? 4 : 0));
      out[i + 1] = Math.min(255, val + (val >= paper - 2 ? 2 : 0));
      out[i + 2] = val >= paper - 2 ? val - 2 : val;
      out[i + 3] = 255;
    }
  }
  d.set(out);
}

async function imageDataFromUrl(src: string): Promise<{
  data: ImageData;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
}> {
  const dataUrl = await toDataUrl(src);
  const img = await loadImage(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const { canvas, ctx } = makeContext(w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return { data: ctx.getImageData(0, 0, w, h), canvas, ctx, w, h };
}

/**
 * Render a deterministic, stage-appropriate fallback.
 * `precedingDataUrl` (when provided) is the prior stage in the chain.
 */
export async function buildStageFallback(
  masterDataUrl: string,
  stageId: StageId,
  precedingDataUrl?: string | null,
  medium: Medium = "watercolor",
  tutorial?: Tutorial,
): Promise<string> {
  const master = await imageDataFromUrl(masterDataUrl);
  const { canvas, ctx, w, h } = master;

  if (stageId === "finished") {
    ctx.putImageData(master.data, 0, 0);
    return canvas.toDataURL("image/png");
  }

  // Spatial bandwidth increases with the actual stage. Broad early masses
  // suppress finish details; the crop and dimensions stay exactly aligned.
  const scale = Math.min(1, previewResolution(stageId) / Math.max(w, h));
  const small = makeContext(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
  small.ctx.imageSmoothingQuality = "high";
  small.ctx.drawImage(canvas, 0, 0, small.canvas.width, small.canvas.height);
  const broad = makeContext(w, h);
  broad.ctx.imageSmoothingQuality = "high";
  broad.ctx.drawImage(small.canvas, 0, 0, w, h);
  const broadMaster = broad.ctx.getImageData(0, 0, w, h);
  if (stageId === "pencil-sketch") {
    // Extract at planning-plate scale, not every edge of the original.
    const sketch = small.ctx.getImageData(0, 0, small.canvas.width, small.canvas.height);
    pencilLines(sketch.data, small.canvas.width, small.canvas.height);
    small.ctx.putImageData(sketch, 0, 0);
    ctx.drawImage(small.canvas, 0, 0, w, h);
    return canvas.toDataURL("image/png");
  }

  let foundation = ctx.createImageData(w, h);
  foundation.data.fill(250);
  if (precedingDataUrl) {
    const prev = await imageDataFromUrl(precedingDataUrl);
    if (prev.w === w && prev.h === h) {
      foundation = prev.data;
    } else {
      const resized = makeContext(w, h);
      resized.ctx.drawImage(prev.canvas, 0, 0, w, h);
      foundation = resized.ctx.getImageData(0, 0, w, h);
    }
  }
  // Reconstruct missing preceding passes, avoiding a near-white or finished
  // color reset when a learner retries one isolated stage.
  if (!precedingDataUrl && stageId !== "value-study") {
    const prior = stageId === "first-wash" ? ["value-study"] as const
      : stageId === "second-wash" ? ["value-study", "first-wash"] as const
      : ["value-study", "first-wash", "second-wash"] as const;
    for (const id of prior) applyMaterialStage(foundation.data, broadMaster.data, medium, id);
  }
  const step = tutorial?.steps[["pencil-sketch", "value-study", "first-wash", "second-wash", "refinement", "finished"].indexOf(stageId)];
  const focus = step?.focusBox ? { width: w, height: h, box: step.focusBox } : undefined;
  applyMaterialStage(foundation.data, broadMaster.data, medium, stageId, focus);

  ctx.putImageData(foundation, 0, 0);
  return canvas.toDataURL("image/png");
}
