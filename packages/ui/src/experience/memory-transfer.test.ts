import test from "node:test";
import assert from "node:assert/strict";
import { copyMemories, transferredMemory } from "./memory-transfer";
import { readArtworkMemories } from "./artwork-memories";

const curation = "b".repeat(64);
const record = { title: "The Loire", savedAt: 90, note: "河边", image: "https://invalid.example/tracker",
  id: JSON.stringify([curation, "artic-73054"]),
  href: "/gallery/local/immersive?view=experience&recipeVersion=experience-v2&phase=walk&artworkId=artic-73054&releaseVersion=2026-11-19-open-gap-739&query=river&curationId=" + curation };

test("transfer accepts only matching saved exhibition routes and rebuilds the preview locally", () => {
  assert.match(transferredMemory(record)!.image, /^\/artduo-artwork\/artic-73054\?/);
  for (const href of ["//other.example", "https://other.example" + record.href, record.href.replace("73054","7"),
    record.href.replace("phase=walk","phase=closing"),record.href.replace(curation,"a".repeat(64))]) {
    assert.equal(transferredMemory({ ...record, href }), undefined);
  }
});

test("copying twice leaves an existing local edit alone", () => {
  const m = new Map<string,string>();
  const storage = { get length(){return m.size}, key:(i:number)=>[...m.keys()][i]??null,
    setItem:(k:string,v:string)=>m.set(k,v),getItem:(k:string)=>m.get(k)??null,removeItem:(k:string)=>m.delete(k),clear:()=>m.clear() };
  assert.deepEqual(copyMemories(storage, [], [record, record, null]), { copied:1, skipped:1 });
  assert.equal(copyMemories(storage, readArtworkMemories(storage), [{ ...record, note:"另一次" }]).copied, 0);
  assert.equal(readArtworkMemories(storage)[0]!.note,"河边");
});
