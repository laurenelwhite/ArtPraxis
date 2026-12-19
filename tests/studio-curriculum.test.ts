import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mediumSchema, type Tutorial } from "../src/lib/tutorial-schema";
import { buildStudioTeachingPrompt, getStudioCurriculum, getStageTeaching, LEVEL_COACHING, STUDIO_STAGE_IDS } from "../src/lib/studio-curriculum";
import { buildProgression } from "../src/lib/progression";
import { buildStageImagePrompt, buildMasterPrompt, STAGE_ORDER } from "../src/lib/stage-image-prompts";
import { alignGeneratedTeaching, reviewTeaching } from "../src/lib/tutorial-teaching-review";

function sample(): Tutorial {
  return {
    title: "Pear and bowl", overview: "A study of overlapping forms.", difficulty: "intermediate", estimatedMinutes: 60,
    composition: { focalPoint: "Pear at bowl rim", majorShapes: ["Pear", "Bowl"], valuePlan: "Light pear against dark bowl", lightDirection: "Upper left" },
    valueMap: { lights: "Pear left", midtones: "Pear right", darks: "Bowl shadow", squintTest: "Pear separates from bowl" },
    visualGuides: { focalPoint: { x: 40, y: 50, label: "Pear" }, lightArrow: { start: {x: 1,y: 1}, end: {x: 20,y: 20}, label: "Light" }, regions: [], suggestedCrop: null },
    palette: [{ name: "Burnt Sienna", hex: "#AA5522", role: "earth", mixingNote: "Test a pale wash", ratio: "As needed" }],
    materials: [], creativeChoices: ["Quiet the background", "Keep rim soft"],
    steps: getStudioCurriculum("watercolor").passes.map(([instruction, checkpoint, recovery], i) => ({
      order: i+1, title: `Pass ${i+1}`, objective: `Goal for pear ${i+1}`, instruction: instruction + "\nCompare the pear to the rim.",
      technique: `Handling ${i+1}`, checkpoint, commonMistake: recovery, visualCue: `Visible state of pear ${i+1}`,
      paletteNames: ["Burnt Sienna"], estimatedMinutes: 10, focusBox: null,
    })),
  };
}

test("all 21 medium/level pairs have six distinct material passes, checkpoints and recovery advice", () => {
  const sourceRegister = readFileSync("docs/curriculum/FINE_ARTS_SOURCES.md", "utf8");
  assert.deepEqual(STUDIO_STAGE_IDS, STAGE_ORDER);
  const prompts = new Set<string>();
  for (const medium of mediumSchema.options) {
    const c = getStudioCurriculum(medium);
    assert.equal(c.passes.length, 6);
    for (const id of c.sources) assert.ok(sourceRegister.includes("| "+id+" |"), id);
    assert.equal(new Set(c.passes.map(p => p[0])).size, 6);
    assert.equal(new Set(c.passes.map(p => p[1])).size, 6);
    assert.equal(new Set(c.passes.map(p => p[2])).size, 6);
    for (const level of ["beginner","intermediate","advanced"] as const) {
      const prompt = buildStudioTeachingPrompt(medium, level);
      prompts.add(prompt);
      assert.ok(prompt.includes(LEVEL_COACHING[level]));
      assert.ok(prompt.includes(c.materials));
      assert.ok(prompt.includes(c.color));
      assert.match(prompt, /visible evidence/);
      assert.match(prompt, /commonMistake names a specific error AND the recovery/);
      assert.match(prompt, /active work/);
      for (const [action,check,recovery] of c.passes) assert.ok(prompt.includes(action) && prompt.includes(check) && prompt.includes(recovery));
      assert.ok(prompt.length < 10000, "bounded prompt");
    }
  }
  assert.equal(prompts.size, 21);
});

test("medium technique differences are substantive", () => {
  assert.match(getStudioCurriculum("watercolor").passes[3][0], /dry for a crisp glaze/);
  assert.match(getStudioCurriculum("oil").materials, /Solvent-free/);
  assert.match(getStudioCurriculum("pastel").passes[3][2], /tooth/);
  assert.match(getStudioCurriculum("charcoal").materials, /never blow/);
  assert.match(getStudioCurriculum("pen").color, /permanent ink/);
  assert.match(getStudioCurriculum("acrylic").materials, /never prescribe a universal dilution/);
});

test("structural review and metadata repair do not rewrite teaching prose", () => {
  const t = sample();
  assert.deepEqual(reviewTeaching(t), []);
  t.steps[1].instruction = t.steps[0].instruction;
  t.steps[1].order = 9;
  t.steps[1].paletteNames = [" burnt SIENNA ", "unknown"];
  t.steps[1].focusBox = {x: 95,y: 97,width: 20,height: 10,label:"Pear"};
  t.steps[2].checkpoint = " ";
  assert.deepEqual(new Set(reviewTeaching(t)), new Set(["repeated_instruction", "stage_order", "unknown_palette_reference", "guide_bounds", "blank_checkpoint"]));
  const fixed = alignGeneratedTeaching(t,"beginner");
  assert.equal(fixed.steps[1].order, 2);
  assert.deepEqual(fixed.steps[1].paletteNames, ["Burnt Sienna"]);
  assert.deepEqual(fixed.steps[1].focusBox, {x:95,y:97,width:5,height:3,label:"Pear"});
  assert.equal(fixed.steps[1].instruction, t.steps[1].instruction);
  assert.equal(fixed.difficulty, "beginner");
  assert.equal(fixed.estimatedMinutes, 60);
});

test("all six generated teaching fields survive progression and stage-image alignment; legacy lessons still map", () => {
  const t = sample();
  const stages = buildProgression(t,"https://example.invalid/reference","watercolor");
  for (const [i, stage] of stages.entries()) {
    assert.deepEqual(stage.teaching, t.steps[i]);
    assert.equal(stage.paint.checkpoint, t.steps[i].checkpoint);
    if (stage.id !== "finished") {
      const prompt = buildStageImagePrompt({tutorial:t,medium:"watercolor",stageId:stage.id,index:i+1,total:6});
      assert.ok(prompt.includes(t.steps[i].visualCue));
      assert.ok(prompt.includes(getStageTeaching("watercolor",stage.id)[1]));
    }
  }
  assert.ok(buildMasterPrompt(t,"watercolor").includes(t.steps[5].visualCue));
  const legacy = buildProgression({...t, steps:[...t.steps,t.steps[0]]},"","watercolor");
  assert.equal(legacy.length,6);
  assert.ok(legacy.every(s => !s.teaching));
});

test("guide renders generated teaching rather than generic abbreviated tips", () => {
  const guide = readFileSync("src/components/progression/StageGuideColumn.tsx","utf8");
  assert.match(guide, /stage\.teaching\.instruction\.split/);
  assert.match(guide, /stage\.teaching\?\.technique\.trim\(\)/);
  assert.match(guide, /stage\.teaching \? technique : excerpt/);
  assert.match(guide, /stage\.teaching \? mistake : excerpt/);
  assert.match(guide, /stage\.teaching\?\.visualCue/);
});
