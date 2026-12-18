import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_IMAGE_MODEL, DEFAULT_TUTORIAL_MODEL, DEFAULT_VISION_MODEL, resolveGenerationModel, supportsImageInputFidelity } from "../src/lib/generation-models";

describe("provider lifecycle migration", () => {
  it("uses active replacements even for stale explicitly configured aliases", () => {
    assert.equal(resolveGenerationModel("tutorial", "gpt-5-mini-2025-08-07"), DEFAULT_TUTORIAL_MODEL);
    assert.equal(resolveGenerationModel("image", "gpt-image-1.5-2025-12-16"), DEFAULT_IMAGE_MODEL);
    assert.equal(resolveGenerationModel("vision", "gpt-4o-mini"), DEFAULT_VISION_MODEL);
    assert.equal(resolveGenerationModel("image", "gpt-image-2.6-sunburst"), "gpt-image-2.6-sunburst");
  });
  it("omits unsupported fidelity parameters on the current image models", () => {
    assert.equal(supportsImageInputFidelity(DEFAULT_IMAGE_MODEL), false);
    assert.equal(supportsImageInputFidelity("gpt-image-2.6-sunburst"), false);
    assert.equal(supportsImageInputFidelity("gpt-image-2"), false);
  });
  it("keeps both checked-in hosting configurations aligned with the reviewed models", () => {
    for (const file of ["apphosting.yaml", "apphosting.production.example.yaml"]) {
      const source = readFileSync(file, "utf8");
      for (const model of [DEFAULT_TUTORIAL_MODEL, DEFAULT_IMAGE_MODEL, DEFAULT_VISION_MODEL]) assert.ok(source.includes(`value: ${model}`), `${file} misses ${model}`);
      assert.doesNotMatch(source, /value: (gpt-5-mini|gpt-image-1\.5|gpt-4o-mini)\s*\n/);
    }
  });
});
