import { test } from "node:test";
import assert from "node:assert/strict";
import { MEDIA } from "../src/lib/media";
import { ARTISTIC_PROFILES, materialStageDirective, skillFinish, normalizeArtisticReview, artisticReviewPrompt } from "../src/lib/artistic-profile";
import { buildMasterPrompt, buildStageImagePrompt, STAGE_ORDER } from "../src/lib/stage-image-prompts";
import { applyMaterialStage, previewResolution, MATERIAL_PREVIEW_VERSION, needsMaterialPreviewUpgrade } from "../src/lib/material-stage-preview";
import type { Tutorial } from "../src/lib/tutorial-schema";
import type { StageImageRecord } from "../src/lib/progression";

test("each public medium × level has an independent naturalistic master and five material-specific stage prompts", () => {
  for (const medium of MEDIA) for (const level of ["beginner", "intermediate", "advanced"] as const) {
    const tutorial = { title: "A still life", overview: "", composition: { focalPoint: "jug", majorShapes: ["jug", "pear"] }, creativeChoices: [], difficulty: level, steps: [] } as unknown as Tutorial;
    const master = buildMasterPrompt(tutorial, medium);
    assert.ok(master.includes(ARTISTIC_PROFILES[medium].surface));
    assert.ok(master.includes(skillFinish(level)));
    assert.match(master, /No cartoon/);
    assert.doesNotMatch(master, /Count every major flower|gallery-quality/);
    for (const [i, stageId] of STAGE_ORDER.slice(0, -1).entries()) {
      const prompt = buildStageImagePrompt({ tutorial, medium, stageId, index: i+1, total: 6 });
      assert.ok(prompt.includes(materialStageDirective(medium, stageId)), medium+" "+stageId);
      assert.doesNotMatch(prompt, /sunlit flowers|dark or mid-gray sky|traditional watercolor instruction book/);
    }
  }
});
test("art scores are separate, validated and weighted, with no synthetic perfect score", () => {
  assert.equal(normalizeArtisticReview(null), null);
  assert.equal(normalizeArtisticReview({scores: {materialCredibility: 100}}), null);
  assert.equal(normalizeArtisticReview({scores: {materialCredibility: 8, naturalisticForm: 8, markMaking: 6, levelFit: 8}})?.total, 7.5);
  assert.match(artisticReviewPrompt("oil","beginner","master"), /NEVER change the composition verdict/);
});
test("early tonal studies distinguish mediums; charcoal remains neutral, oil earthy, watercolor reserves highlights", () => {
  const source = new Uint8ClampedArray([18, 43, 115, 255, 160, 100, 50, 255, 254, 252, 250, 255]);
  const outputs = MEDIA.map(medium => {
    const data = new Uint8ClampedArray(source.length).fill(250);
    applyMaterialStage(data, source, medium, "value-study");
    applyMaterialStage(data, source, medium, "first-wash");
    assert.equal(data[3],255);
    assert.equal(data[7],255);
    assert.equal(data[11],255);
    return data;
  });
  assert.equal(new Set(outputs.map(d=>d.join(","))).size,5);
  const watercolor=outputs[0], oil=outputs[2], charcoal=outputs[4];
  assert.ok(watercolor[8]>245 && watercolor[9]>245 && watercolor[10]>240);
  assert.ok(oil[0]>oil[2]);
  assert.equal(charcoal[0],charcoal[1]); assert.equal(charcoal[1],charcoal[2]);
  assert.ok(previewResolution("value-study") < previewResolution("first-wash"));
  assert.ok(previewResolution("first-wash") < previewResolution("second-wash"));
  assert.ok(previewResolution("second-wash") < previewResolution("refinement"));
});
test("stage focus limits changes outside selected region; upgrade only legacy fallback plates", () => {
  const src = new Uint8ClampedArray(16).fill(80);
  const data = new Uint8ClampedArray(16).fill(250);
  applyMaterialStage(data, src, "acrylic", "first-wash", {width:4,height:1,box:{x:0,y:0,width:10,height:100}});
  assert.ok(data[0]<data[12]);
  const old = {stageId:"first-wash",fallback:true,generationStatus:"ready",targetImageUrl:"old"} as StageImageRecord;
  assert.ok(needsMaterialPreviewUpgrade(old));
  assert.ok(!needsMaterialPreviewUpgrade({...old,previewVersion:MATERIAL_PREVIEW_VERSION}));
  assert.ok(!needsMaterialPreviewUpgrade({...old,fallback:false}));
  assert.ok(!needsMaterialPreviewUpgrade({...old,stageId:"finished"}));
});
