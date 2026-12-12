import assert from "node:assert/strict";
import test from "node:test";
import { canWarmArtpad, createArtLoader } from "./artpad-assets";

test("paint speculation stays off metered and slow connections", () => {
  for (const effectiveType of ["slow-2g", "2g", "3g"]) assert.equal(canWarmArtpad({ effectiveType }), false);
  assert.equal(canWarmArtpad({ saveData: true, effectiveType: "4g" }), false);
  assert.equal(canWarmArtpad({ effectiveType: "4g" }), true);
  assert.equal(canWarmArtpad(undefined), true);
});

test("one pending decode supplies the canvas, comparison image and thumbnail", async () => {
  const image = {} as HTMLImageElement;
  let requests = 0;
  const a = createArtLoader(async () => {
    requests++;
    return { url: "blob:scan", image };
  }, async () => assert.fail("unexpected second request"));
  const ready = a.warm("lilies");
  a.warm("lilies");
  assert.equal(a.drawingUrl("lilies"), undefined);
  const open = a.load("lilies");
  assert.equal(await ready, true);
  assert.equal(await open, image);
  assert.equal(await a.load("lilies"), image);
  assert.equal(a.url("lilies"), "blob:scan");
  assert.equal(a.drawingUrl("lilies"), "blob:scan");
  assert.equal(requests, 1);
  await a.warm("starry");
  assert.match(a.url("lilies"), /\/artpad\/lilies.webp$/);
});

test("a failed speculative transfer falls back to a normal open", async () => {
  const image = {} as HTMLImageElement;
  const a = createArtLoader(async () => { throw new Error("transfer"); }, async () => image);
  const ready = a.warm("wheat");
  const pending = a.load("wheat");
  assert.equal(await ready, false);
  assert.equal(await pending, image);
  assert.match(a.drawingUrl("wheat")!, /wheat.webp$/);
});
