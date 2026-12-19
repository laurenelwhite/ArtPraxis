import assert from "node:assert/strict";
import { test } from "node:test";
import { applyDilutedPigment, deepenPigment } from "../src/lib/stage-tones";

const array = (...pixels: number[][]) => new Uint8ClampedArray(pixels.flat());
const distance = (a: Uint8ClampedArray,b: Uint8ClampedArray) => a.reduce((sum, n, i) => sum + Math.abs(n - b[i]), 0);

test("a first wash deposits visible diluted pigment even on darker value-map regions", () => {
  const foundation = array([176,176,176,255],[252,252,252,255],[222,222,222,255]);
  const master = array([40,85,150,255],[252,251,247,255],[180,70,40,255]);
  applyDilutedPigment(foundation,master);
  assert.ok(foundation[2] - foundation[0] > 40, "blue mass must remain blue, not gray");
  assert.ok(foundation[8] - foundation[10] > 50, "warm mass must remain warm");
  assert.ok(foundation[0] > master[0] && foundation[2] > master[2], "wash must be lighter than the finished dark");
  assert.ok(foundation[4] >= 249 && foundation[5] >= 248 && foundation[6] >= 243, "reserved highlights stay paper");
});

test("successive passes progressively approach the same master, without extra generation", () => {
  const master = array([40,90,150,255],[200,105,55,255]);
  const first = array([176,176,176,255],[250,250,250,255]);
  applyDilutedPigment(first,master);
  const second = new Uint8ClampedArray(first);
  deepenPigment(second,master,.46);
  const refined = new Uint8ClampedArray(second);
  deepenPigment(refined,master,.62);
  assert.ok(distance(first,master) > distance(second,master));
  assert.ok(distance(second,master) > distance(refined,master));
  assert.ok(distance(refined,master) > 0);
});

test("monochrome master has no unintended colored cast beyond warm paper", () => {
  const foundation = array([176,176,176,255]);
  applyDilutedPigment(foundation,array([80,80,80,255]));
  assert.ok(Math.max(...foundation.slice(0,3))-Math.min(...foundation.slice(0,3)) <= 5);
});
