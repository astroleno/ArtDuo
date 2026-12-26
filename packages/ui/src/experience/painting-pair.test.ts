import test from "node:test";
import assert from "node:assert/strict";
import { paintingPair } from "./painting-pair";

test("compare only the current neighbours, preferring a specific shared fact", () => {
  const left = { artwork: { id: "left" }, visibleSubjects: ["water", "boats"] as ("water" | "boats")[],
    appearance: { meanLightness: .6, chroma: .1 } };
  const right = { ...left, artwork: { id: "right" }, appearance: { meanLightness: .3, chroma: .2 } };
  assert.match(paintingPair(left, right)!, /船只.*整体更暗/u);
  assert.match(paintingPair(right, left)!, /船只.*整体更亮/u);
  assert.doesNotMatch(paintingPair({ ...left, visibleSubjects: ["water"] }, right)!, /船只/u);
  assert.equal(paintingPair(left, left), undefined);
  assert.equal(paintingPair({ artwork: { id: "other" } }, right), undefined);
  assert.equal(paintingPair({ ...right, artwork: left.artwork, visibleSubjects: undefined }, right), undefined);
  assert.match(paintingPair({ artwork: left.artwork, spatialFraming: "open" }, { artwork: right.artwork, spatialFraming: "enclosed" })!, /远处/u);
});
