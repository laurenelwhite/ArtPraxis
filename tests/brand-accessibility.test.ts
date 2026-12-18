import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function luminance(hex: string) {
  const rgb = [1,3,5].map(i => Number.parseInt(hex.slice(i,i+2),16)/255)
    .map(v => v <= 0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
  return rgb[0]*0.2126 + rgb[1]*0.7152 + rgb[2]*0.0722;
}
function contrast(a: string, b: string) {
  const x=luminance(a), y=luminance(b);
  return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
}
test("approved brand colors remain authoritative, and muted ink meets AA on warm paper", () => {
  const layout = readFileSync("src/app/layout.tsx","utf8");
  const tokens = readFileSync("src/styles/artpraxis-tokens.css","utf8");
  const brand = JSON.parse(readFileSync("docs/brand/artpraxis-design-tokens.json","utf8"));
  assert.match(layout,/docs\/brand\/artpraxis-design-tokens\.css/);
  const paper=brand.brand.color.warmWhite.value;
  const ink=brand.brand.color.indigo.value;
  const muted=tokens.match(/--ap-color-ink-muted:(#[a-f\d]{6})/i)?.[1];
  assert.ok(muted);
  assert.ok(contrast(ink,paper) >= 4.5);
  assert.ok(contrast(muted,paper) >= 4.5);
  assert.ok(contrast(brand.brand.color.redEarth.value,paper) >= 4.5);
  assert.match(tokens,/--color-indigo:var\(--artpraxis-indigo\)/);
});
test("generation wait is indeterminate unless actual state is available and uses unique label ids", () => {
  const loader=readFileSync("src/components/studio/LessonLoadingView.tsx","utf8");
  assert.match(loader,/useId\(\)/);
  assert.match(loader,/atelier-wait-track--indeterminate/);
  assert.doesNotMatch(loader,/aria-valuenow/);
});
test("public homepage does not wait for authentication or redirect signed-in studio visitors", () => {
  const root=readFileSync("src/app/layout.tsx","utf8");
  const studio=readFileSync("src/app/(app)/layout.tsx","utf8");
  const home=readFileSync("src/app/page.tsx","utf8");
  assert.doesNotMatch(root,/AuthProvider/);
  assert.match(studio,/AuthProvider/);
  assert.doesNotMatch(home,/HomeGate|router\.replace/);
});
