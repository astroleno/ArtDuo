import assert from "node:assert/strict";
import test from "node:test";
import { divide, initialCells, planEncounter, workIds } from "./index";

test("a populated show has one reproducible encounter before the exit", () => {
  assert.equal(planEncounter("empty","",[],.4),undefined);
  for (let count=1; count<=24; count++) {
    const ids = Array.from({length:count},(_,i)=>String(i));
    for (let i=0; i<30; i++) {
      const args = [String(i),"海边",ids,.75] as const;
      const pick = planEncounter(...args)!;
      assert.deepEqual(pick,planEncounter(...args));
      assert.ok(pick.after >= Math.ceil(count*.46) && pick.after <= Math.max(1,count-1));
    }
  }
});

test("weights, recent exhibits and the actual paintings affect the choice", () => {
  const all = new Set(), slots = new Set();
  let nights = 0, waves = 0;
  for (let i=0; i<512; i++) {
    const id = "ex-"+i;
    const show = planEncounter(id,"星夜",["1","2","3","4","5","6"],.5)!;
    all.add(show.work); slots.add(show.after);
    if (show.work === "starry") nights++;
    if (show.work === "wave") waves++;
    const other = planEncounter(id,"海",["met-45434","artic-16568"],1,["starry"])!;
    assert.equal(other.work,"grid");
    assert.ok(!["grid","wave"].includes(planEncounter(id,"海",["1"],.7,["grid","wave"])!.work));
  }
  assert.deepEqual(all,new Set(workIds));
  assert.ok(nights > waves*2 && slots.size > 1);
});

test("the original frame and lines stay outside fillable cells and cuts are local", () => {
  const cells = initialCells();
  assert.equal(divide(cells,[.24,.1],0,.01),undefined);
  assert.equal(divide(cells,[.6,.01],0,.01),undefined);
  assert.equal(divide(cells,[.6,.03],1,.01),undefined);
  assert.deepEqual(divide(cells,[.6,.5],2,.01),[.59,.021,.61,.71]);
  assert.equal(divide(cells,[.6,.45],0,.01),undefined);
  assert.deepEqual(divide(cells,[.8,.3],1,.01),[.61,.29,.982,.31]);
  assert.deepEqual(divide(cells,[.4,.3],0,.01),[.258,.021,.59,.71]);
  assert.equal(cells.length,9);
});
