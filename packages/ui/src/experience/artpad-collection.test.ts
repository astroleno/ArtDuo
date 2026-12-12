import assert from "node:assert/strict";
import test from "node:test";
import { paintingStop } from "./artpad-collection";

function show(...levels: number[]) {
  const stages = levels.map((arousal, i) => ({ arousal, id: String(i) }));
  const units = stages.map(({id}) => ({ artwork: {id}, stageId: id }));
  return { units, stages };
}

test("a preferred invitation can move to a gentler transition or away from sculpture", () => {
  const calm = show(.3,.3,.3,.3,.3,.3);
  assert.equal(paintingStop(calm, 3), 3);
  assert.equal(paintingStop(calm, 5), 4);
  assert.equal(paintingStop(calm, 2, "1"), 4);
  assert.equal(paintingStop(show(.2,.2,.7,.7,.8,.8), 2), 3);
  assert.equal(paintingStop(show(.2,.2,.2), 2, "0"), undefined);
  assert.equal(paintingStop(show(.2,.2), 1), undefined);
});
