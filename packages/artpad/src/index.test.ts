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
    assert.ok(!["wave","lilies","starry"].includes(other.work));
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

test("recent works and originals are excluded, even as the pool expands",()=>{
  const recent=workIds.slice(0,5);
  const avoid=["met-45434","artic-16568"];
  for(let i=0;i<240;i++){
    const {work}=planEncounter("ex"+i,"海浪",avoid,.2,recent)!;
    assert.ok(![...recent,"wave","lilies"].includes(work));
  }
});

test("speed narrows a stroke, pressure loads it and seeds are repeatable",async()=>{
  const {dynamics,randomSource}=await import("./brush");
  const slow=dynamics(.012,65,.5,.1), fast=dynamics(.012,5,.5,.1);
  assert.ok(slow.force>fast.force && slow.speed<fast.speed);
  assert.ok(dynamics(.012,65,.8,.1).force>slow.force);
  const r=randomSource(178),replay=randomSource(178);
  for(let i=0;i<100;i++)assert.equal(r(),replay());
});
