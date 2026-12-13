import test from "node:test";
import assert from "node:assert/strict";
import { wetPaint } from "./material";
import type { Brush, Tip } from "./brush";
import { layGrid } from "./grid";
import type { Cell } from "./index";

test("crossed impasto picks up the wet trail, replay clears it and distant paint stays pure", () => {
  const wet = wetPaint(900,700);
  let color = "";
  const base: Brush = { spacing:[1,1,1], step(t) { color = t.c; } };
  const stroke = (x:number,c:string) => {
    wet.load(base).step({x,y:300,c,radius:15,force:1} as Tip);
    return color;
  };
  const run = () => [stroke(255,"#0000ff"),stroke(255,"#ffff00"),stroke(610,"#ff0000")];
  const first = run();
  assert.equal(first[0],"#0000ff");
  assert.notEqual(first[1],"#ffff00");
  assert.equal(first[2],"#ff0000");
  wet.clear();
  assert.deepEqual(run(), first);
});

test("nearby cuts lock within the open rectangle, old grid strokes stay at the pointer", () => {
  function cut(version: 2 | 4, x: number) {
    const cells:Cell[] = [[0,0,1,1]];
    layGrid({canvas:{width:1000,height:900},fillRect(){}} as unknown as CanvasRenderingContext2D, cells,
      { version, points:[[x,.4]], mode:2, color:"#ff0000", size:23 }, []);
    return (cells[0]![2]+cells[1]![0])/2;
  }
  assert.equal(cut(4,.61),.618);
  assert.equal(cut(4,.56),.56);
  assert.equal(cut(2,.61),.61);
});
