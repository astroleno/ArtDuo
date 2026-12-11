import assert from "node:assert/strict";
import test from "node:test";
import { readArtworkMemories, removeArtworkMemory, saveArtworkMemory } from "./artwork-memories";

test("a work may recur across exhibitions and edits update only the selected memory", () => {
  const values = new Map<string, string>();
  const storage: Storage = {
    get length() { return values.size; }, clear: () => values.clear(), getItem: key => values.get(key) ?? null,
    key: index => [...values.keys()][index] ?? null, removeItem: key => { values.delete(key); },
    setItem: (key, value) => { values.set(key, value); },
  };
  const work = { id: "one", title: "Moon", image: "/moon.webp", href: "/ArtDuo/gallery/local/immersive?phase=walk", note: "第一次", savedAt: 1 };
  saveArtworkMemory(storage, work);
  saveArtworkMemory(storage, { ...work, id: "two", note: "第二次", savedAt: 2 });
  storage.setItem("artduo:artwork-memory:v1:broken", "{");
  saveArtworkMemory(storage, { ...work, id: "invalid", href: "//outside.example/" });
  assert.deepEqual(readArtworkMemories(storage).map(item => item.note), ["第二次", "第一次"]);
  saveArtworkMemory(storage, { ...work, note: "再看", savedAt: 3 });
  removeArtworkMemory(storage, "two");
  assert.deepEqual(readArtworkMemories(storage).map(item => item.note), ["再看"]);
});
