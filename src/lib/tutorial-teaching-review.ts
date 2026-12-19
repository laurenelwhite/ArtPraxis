import type { Tutorial } from "@/lib/tutorial-schema";

/** Machine-checkable integrity, not an artistic quality score. */
export function reviewTeaching(tutorial: Tutorial): string[] {
  const flags = new Set<string>();
  if (tutorial.steps.length !== 6) flags.add("stage_count");
  const canonical = (v: string) => v.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const names = new Set(tutorial.palette.map(p => canonical(p.name)));
  const required = ["objective", "instruction", "technique", "checkpoint", "commonMistake", "visualCue"] as const;
  for (const field of required) {
    const seen = new Set<string>();
    for (const step of tutorial.steps) {
      const value = canonical(step[field]);
      if (!value) flags.add("blank_" + field);
      else if (seen.has(value)) flags.add("repeated_" + field);
      seen.add(value);
    }
  }
  for (const [i, step] of tutorial.steps.entries()) {
    if (step.order !== i + 1) flags.add("stage_order");
    if (step.paletteNames.some(name => !names.has(canonical(name)))) flags.add("unknown_palette_reference");
    if (canonical(step.instruction) === canonical(step.objective)) flags.add("action_repeats_objective");
  }
  const boxes = [...tutorial.visualGuides.regions, tutorial.visualGuides.suggestedCrop, ...tutorial.steps.map(s => s.focusBox)];
  if (boxes.some(box => box && (box.x + box.width > 100 || box.y + box.height > 100))) flags.add("guide_bounds");
  return [...flags];
}

/** Repair only structural metadata; leave teaching prose untouched. */
export function alignGeneratedTeaching(tutorial: Tutorial, difficulty: Tutorial["difficulty"]): Tutorial {
  const normalize = (v: string) => v.trim().toLowerCase();
  const names = new Map(tutorial.palette.map(p => [normalize(p.name), p.name]));
  const fit = <T extends { x: number; y: number; width: number; height: number }>(box: T): T => {
    const x = Math.min(99, box.x), y = Math.min(99, box.y);
    return { ...box, x, y, width: Math.min(box.width, 100 - x), height: Math.min(box.height, 100 - y) };
  };
  const steps = tutorial.steps.map((s, i) => ({
    ...s,
    order: i + 1,
    paletteNames: [...new Set(s.paletteNames.flatMap(n => names.get(normalize(n)) || []))],
    focusBox: s.focusBox ? fit(s.focusBox) : null,
  }));
  return {
    ...tutorial,
    difficulty,
    estimatedMinutes: steps.reduce((sum, s) => sum + s.estimatedMinutes, 0),
    steps,
    visualGuides: {
      ...tutorial.visualGuides,
      regions: tutorial.visualGuides.regions.map(fit),
      suggestedCrop: tutorial.visualGuides.suggestedCrop ? fit(tutorial.visualGuides.suggestedCrop) : null,
    },
  };
}
