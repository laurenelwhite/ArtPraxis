import type { Medium, Tutorial } from "@/lib/tutorial-schema";
import type { StageId } from "@/lib/progression";

type MaterialProfile = {
  surface: string;
  finish: string;
  layout: string;
  values: string;
  initial: string;
  development: string;
  refinement: string;
  avoid: string;
};

// Material and teaching criteria, rather than imitating any named artist.
export const ARTISTIC_PROFILES: Record<Medium, MaterialProfile> = {
  watercolor: {
    surface: "natural-white cold-pressed watercolor paper",
    finish: "Transparent pigment suspended in water; visible paper tooth, wet-in-wet transitions, occasional granulation, crisp dry-paper accents, and luminous reserved whites. Let a few washes merge; preserve purposeful negative space and lost-and-found edges.",
    layout: "Sparse, barely visible graphite locating only major silhouettes, overlaps and proportions; leave ample clean paper.",
    values: "Map large light, middle and shadow families with sparse pale graphite or a very pale neutral study. Reserve highlights and avoid continuous tonal modeling.",
    initial: "Lay pale, broad transparent washes into selected large connected light and middle-value masses; leave substantial unpainted paper and some whole forms at the layout stage. No tiny brush marks or dark modeling.",
    development: "Glaze selected dried middle and shadow masses, preserving the original luminous lights and initial wash boundaries. Model only major planes; keep secondary forms and large passages unresolved.",
    refinement: "Strengthen only key shadow accents and focal edges; add a few dry-brush marks following form. Keep earlier washes visible and some edges soft.",
    avoid: "Opaque digital fills, universal outlines, airbrushed gradients, uniformly faded finished imagery, gouache-like highlights everywhere, photographic detail.",
  },
  acrylic: {
    surface: "gesso-primed fine canvas or acrylic painting paper",
    finish: "Physical acrylic pigment, varied opaque and semi-transparent brush marks, natural hue and value mixtures, subtle dry-brush edge texture, layered planes and selective detail. Colors model believable light without unnaturally saturated outlines.",
    layout: "Light graphite or thin brush construction lines over the prepared ground; no finished shading.",
    values: "Block a few broad, simple tonal masses in neutral thin acrylic over the ground; leave unpainted regions.",
    initial: "Place broad, mostly opaque mixed local-color patches with visible flat-brush edges; cover major planes selectively, leaving exposed ground between unresolved forms. Do not render highlights or texture detail.",
    development: "Build opaque midtone and shadow planes over the dried block-in; mix transitional colors, paint over some joins, and leave unrefined shapes visible.",
    refinement: "Model focal forms with targeted opaque strokes, dry-brush edges or thin color glazes, preserving broad secondary brushwork.",
    avoid: "Watercolor wash behavior everywhere, flat vector fills, synthetic gradients, black contour lines, plastic gloss, photographic detail.",
  },
  oil: {
    surface: "primed fine linen or smooth painting panel",
    finish: "Naturalistic traditional oil paint, coherent warm/cool modeling, thin translucent darks, fuller opaque lights, deliberate blended or broken strokes, selective impasto and varied edges. Subordinate secondary areas to the focal plane.",
    layout: "Light charcoal or thin earthy brush drawing of major proportions on a prepared ground.",
    values: "Use a restrained earth-tone or neutral grisaille value plan, narrow value range and broad shadow shapes; expose ground and keep detailed forms unfinished.",
    initial: "Lay thin, lean earth-toned underpainting and large shadow masses, with wiped-out lights; only a few restrained local-color notes. Leave toned ground evident. No thick paint, glazing detail or finished textures.",
    development: "Place thicker mixed local-color midtones and lights over the set underpainting, leaving thin darks showing; use broad brushwork and partially resolved edges.",
    refinement: "Use controlled blending, scumbling, selective transparent color glazes and opaque accents. Concentrate thicker paint and detail in the light and focal passages.",
    avoid: "Watercolor paper blooms, thick detail in the lean underpainting, uniform digital gloss, plastic 3D surfaces, airbrush smoothness, hard outlines.",
  },
  pastel: {
    surface: "fine-tooth toned pastel paper",
    finish: "Matte dry pigment with broken directional strokes, deliberately layered color, visible paper tooth in quieter passages, varied pressure and limited blending. Describe light with juxtaposed colors and soft versus decisive edges.",
    layout: "A sparse light pastel-pencil or firm pastel construction drawing on toned paper; no dense fill.",
    values: "Light pressure broad side-of-stick marks for basic value masses; let the middle-toned ground show through.",
    initial: "Broad sparse side-of-stick color masses with visible exposed tooth and broken coverage; organize temperature and shadow shapes without smearing into a complete image.",
    development: "Layer lighter and darker dry strokes with varied pressure over the initial masses, leaving some toned paper and lower marks visible. Avoid saturating the tooth too early.",
    refinement: "Place selective broken strokes, higher-chroma accents and sharper focal edges; retain open paper tooth elsewhere.",
    avoid: "Liquid washes, wet shine, watercolor blooms, heavy uniform smudging, synthetic soft-focus, digitally smooth gradients or black outlines.",
  },
  charcoal: {
    surface: "light natural-white textured drawing paper",
    finish: "Genuine dry charcoal in neutral gray and black: broad side-stick masses, varied granular and stumped tones, pressure-sensitive lines, lifted lights, and sparse deep compressed-charcoal accents. Tonal forms, not outlined cartoons.",
    layout: "Light sparse vine-charcoal gesture and construction contours; barely any filled shading.",
    values: "Group broad light and shadow families with pressure-light charcoal; keep paper whites and avoid full-range black.",
    initial: "Lay broad side-of-stick light-to-mid charcoal shadow masses, with paper tooth and untouched lights. Keep contours sparse and reserve deep blacks.",
    development: "Build dark masses by layering charcoal; use selective stumping and lifted light planes. Retain broad form transitions and unfinished textures.",
    refinement: "Lift small highlights with eraser, sharpen selected focal contours and add restrained compressed-charcoal accents; do not uniformly sharpen.",
    avoid: "Color pigment, ink outlines, watercolor blooms, hard posterized gray bands, uniform shading, a black-and-white photographic filter.",
  },
  pencil: {
    surface: "light textured drawing paper",
    finish: "Graphite marks with directional hatching, pressure-sensitive tone and selective highlights; naturalistic forms and varied edges.",
    layout: "Sparse pale graphite construction lines.",
    values: "A light value grouping with broad hatching and clean paper.",
    initial: "Light directional hatching for large shadow shapes; no dense black.",
    development: "Layer graphite hatching to describe planes and controlled midtones.",
    refinement: "Add selective darker hatching and lift highlights; keep secondary edges soft.",
    avoid: "Digital monochrome photo filter, opaque wash, perfect vector outlines.",
  },
  pen: {
    surface: "smooth drawing paper",
    finish: "Varied pressure-sensitive ink lines, directional hatch and crosshatch marks, naturalistic forms, deliberate open paper and selective detail.",
    layout: "Sparse pale preparatory graphite lines.",
    values: "Plan grouped values with sparse light hatching and white paper.",
    initial: "Place sparse ink lines and directional hatching only in the main shadow shapes.",
    development: "Add crosshatching and varied line density to model forms; retain open paper.",
    refinement: "Strengthen focal line weight and selective dense hatching; leave lights unmarked.",
    avoid: "Digital grayscale fill, watercolor washes, evenly weighted cartoon outlines.",
  },
};

export function materialStageDirective(medium: Medium, stage: StageId): string {
  const p = ARTISTIC_PROFILES[medium];
  switch(stage) {
    case "pencil-sketch": return p.layout;
    case "value-study": return p.values;
    case "first-wash": return p.initial;
    case "second-wash": return p.development;
    case "refinement": return p.refinement;
    case "finished": return p.finish;
  }
}

export function skillFinish(level: Tutorial["difficulty"]): string {
  switch (level) {
    case "beginner": return "An attainable, accomplished foundation-level atelier study: simplify secondary texture into large believable planes, limited harmonious palette/value families, only essential contours and a few deliberate focal accents. Never confuse simpler handling with childish illustration.";
    case "intermediate": return "An accomplished intermediate atelier study: accurate proportions, grouped values, nuanced color temperature, controlled edge variety, layered brushwork and selected focal details; not exhaustive photographic microdetail.";
    case "advanced": return "An advanced atelier study: sophisticated color and value relationships, convincing reflected light and material handling, deliberate lost-and-found edges, nuanced mark variation, strategically resolved focal detail. High artistic finish, never mechanical photorealism.";
  }
}

export const ARTISTIC_SCORE_KEYS = ["materialCredibility", "naturalisticForm", "markMaking", "levelFit"] as const;
type ScoreKey = typeof ARTISTIC_SCORE_KEYS[number];
export type ArtisticReview = { scores: Record<ScoreKey, number>; total: number; concerns: string[] };

/** Independent advisory assessment; do not make up scores for missing observations. */
export function normalizeArtisticReview(raw: unknown): ArtisticReview | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (!value.scores || typeof value.scores !== "object") return null;
  const scores = value.scores as Record<string, unknown>;
  if (!ARTISTIC_SCORE_KEYS.every(k => typeof scores[k] === "number" && Number.isFinite(scores[k]) && Number.isInteger(scores[k]) && (scores[k] as number) >= 0 && (scores[k] as number) <= 10)) return null;
  const typed = Object.fromEntries(ARTISTIC_SCORE_KEYS.map(k => [k, scores[k]])) as Record<ScoreKey, number>;
  const total = Math.round((typed.materialCredibility * .3 + typed.naturalisticForm * .3 + typed.markMaking * .25 + typed.levelFit * .15) * 10) / 10;
  const concerns = Array.isArray(value.concerns) ? value.concerns.filter((x): x is string => typeof x === "string").slice(0, 4).map(x => x.slice(0, 200)) : [];
  return { scores: typed, total, concerns };
}

export function artisticReviewPrompt(medium: Medium, level: Tutorial["difficulty"], stage: StageId | "master"): string {
  const p = ARTISTIC_PROFILES[medium];
  return [
    "INDEPENDENT ARTISTIC REVIEW: perform the composition checks above exactly as specified; the following additional scores must NEVER change the composition verdict.",
    "Judge candidate as an actual " + medium + " work on " + p.surface + ", not a digital illustration or filtered photo. " + (stage === "master" ? p.finish : materialStageDirective(medium, stage)),
    skillFinish(level),
    "Look especially for: " + p.avoid + " A partially painted stage can be excellently executed; do not penalize intentional incompleteness.",
    "Score each dimension as an integer 0–10: 0–3 absent or materially wrong, 4–6 obvious weaknesses, 7–8 convincing traditional study, 9–10 excellent institute-level example for this stage and skill. Naturalistic form means credible light, perspective and volume, not photographic precision. Mark making means physical variation and appropriate edges.",
    'Add an "artisticReview" field to your JSON: {"scores":{"materialCredibility":0,"naturalisticForm":0,"markMaking":0,"levelFit":0},"concerns":["brief observable limitation"]}. Replace placeholder scores with actual judgments. If imagery is insufficient to assess, return null. Do not claim human expert review.',
  ].join(" ");
}
