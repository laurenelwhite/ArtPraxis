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

test("runtime brand assets use approved palette and real raster paper without cyclic success aliases", () => {
  const tokens = readFileSync("src/styles/artpraxis-tokens.css","utf8");
  const publicCss = readFileSync("src/app/globals.css","utf8");
  const shell = readFileSync("src/app/globals-app-shell.css","utf8");
  assert.match(tokens,/--ap-color-paper-canvas:#F8F5ED/i);
  assert.ok(contrast("#8E8374","#F8F5ED")>=3);
  assert.ok(contrast("#645c52","#F8F5ED")>=4.5);
  assert.match(tokens,/--ap-radius-control:5px/);
  assert.match(tokens,/--ap-color-focus-ring:var\(--artpraxis-indigo\)/);
  assert.match(tokens,/--ap-color-success:#[a-f0-9]{6}/i);
  assert.equal([...tokens.matchAll(/--ap-color-success:/g)].length,1);
  assert.match(tokens,/url\("\/brand\/handmade-paper.webp"\)/);
  assert.match(publicCss,/var\(--ap-paper-texture\)/);
  assert.match(shell,/var\(--ap-paper-texture\)/);
  assert.doesNotMatch(shell,/feTurbulence/);
  assert.doesNotMatch(publicCss,/feTurbulence/);
  assert.ok(contrast("#56634C","#F2ECE3")>=4.5);
  assert.ok(contrast("#8E8374","#F2ECE3")>=3);
});
test("homepage displays the owner's November-approved gull reference and six stages", () => {
  const home = readFileSync("src/app/page.tsx","utf8");
  const files = [...home.matchAll(/"\/images\/gull-watercolor\/([^"]+\.webp)"/g)].map(m=>m[1]);
  assert.equal(files.length,7);
  assert.equal(new Set(files).size,7);
  for (const name of files) assert.ok(readFileSync("public/images/gull-watercolor/"+name).length>1000);
  assert.match(home,/Finished study/);
  assert.doesNotMatch(home,/artpraxis-demo.webp/);
  assert.match(home,/alt=""/); // Decorative editorial photograph, separate from content.
});
test("active app icons are standalone pigment with no older monogram route", () => {
  const logo = readFileSync("src/components/brand/ArtPraxisLogo.tsx","utf8");
  const layout = readFileSync("src/app/layout.tsx","utf8");
  const manifest = readFileSync("src/app/manifest.ts","utf8");
  for(const source of [logo,layout,manifest]) assert.match(source,/artpraxis-pigment-icon/);
  assert.doesNotMatch(layout,/artpraxis-mark.svg/);
  assert.doesNotMatch(manifest,/artpraxis-mark.svg/);
});
