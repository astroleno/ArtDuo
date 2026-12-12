import assert from "node:assert/strict";
import test from "node:test";
import { contourTurn, oilField } from "./oil-flow";

test("the local contour attracts strokes in either direction but ignores a flat wash", () => {
  const pixels = new Uint8ClampedArray(128 * 128 * 4);
  const turn = (heading: number) => contourTurn(pixels, 128, 1, .5, .5, heading);
  assert.equal(turn(.44), 0);
  pixels.fill(255, 64 * 128 * 4);
  assert.ok(turn(.44) < -.7);
  assert.ok(turn(-.44) > .7);
  assert.ok(Math.abs(turn(.44) - turn(.44 + Math.PI)) < 1e-6);
});

test("wind bends around a painted star, keeps its side and straightens after leaving it", () => {
  const field = oilField(1600, 1200, new Uint8ClampedArray(128 * 128 * 4), true, true);
  const point = (x: number, y = 300) => [x, y, 0, 60] as const;
  const empty = field.guide(true);
  field.light({ x: 600, y: 300, radius: 68 });
  const wind = field.guide(true);
  assert.equal(empty(...point(600)).offset, 0);
  assert.ok(wind(...point(525, 299)).turn < 0);
  assert.ok(wind(...point(600, 301)).offset < -1);
  assert.ok(wind(...point(675, 302)).turn > 0);
  assert.equal(wind(...point(1050)).offset, 0);
  assert.equal(field.guide(false)(...point(600)).offset, 0);
  field.clear();
  assert.equal(field.guide(true)(...point(600)).offset, 0);
});

test("native moon steers the original sky only", () => {
  const flat = new Uint8ClampedArray(128 * 128 * 4);
  const drift = (native: boolean, paper: boolean) =>
    oilField(1000, 800, flat, native, paper).guide(true)(905, 136, 0, 40).offset;
  assert.ok(Math.abs(drift(true, false)) > 1);
  assert.equal(drift(true, true), 0);
  assert.equal(drift(false, false), 0);
});
