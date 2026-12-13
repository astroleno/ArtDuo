import assert from "node:assert/strict";
import { test } from "node:test";
import { quickRoute, directedObservation } from "../../lib/quick-route";
import { visualMotifs } from "../../lib/visual-motifs";
import type { WebArtwork } from "../../lib/release-catalog";

test("read only complete directions and keep the requested size", () => {
  const quiet = quickRoute("来八幅画，从巨浪走到宁静的湖面。")!;
  assert.equal(quiet.artworkCount, 8);
  assert.equal(quiet.stages[1]?.label, "沿着水岸");
  assert.ok(quiet.stages[0]!.arousal > quiet.stages[1]!.arousal && quiet.stages[1]!.arousal > quiet.stages[2]!.arousal);
  assert.equal(quickRoute("从月光到热闹的人群")!.pace,"active");
  assert.equal(quickRoute("想看4件作品，缓一口气")!.artworkCount,4);
  for (const query of ["安静，不要水面", "两幅画，从巨浪开始，走向倒影", "从夕阳到热闹再到宁静", "从月夜到日落，最后停在最有活力的地方", "从海浪到《睡莲》", "今天很累，只看莫奈", "不是想从安静到热闹"]) {
    assert.equal(quickRoute(query), undefined, query);
  }
});

test("mixed cues require visible facts in the delivered review", () => {
  const work = { id:"a", imageUrl:"test", visualEvidence:{ reviewer:"local-image-review", artworkId:"a", imagePath:"test",
    imageSha256:"sha256:"+"a".repeat(64), observation:"风磨立在积雪里。远处看不清帆船。没有白云。" } } as unknown as WebArtwork;
  const cues = visualMotifs("我想找雪原边的风车、帆船和白云");
  assert.deepEqual(cues(work).sort(), ["mill","snow"]);
  assert.deepEqual(cues({...work,visualEvidenceUnavailable:true}), []);
  assert.deepEqual(cues({...work,imageUrl:"other"}), []);
  assert.deepEqual(visualMotifs("不要雪地。Don't show windmills.")(work),[]);
});

test("the first and last subjects of a crossing stay separate", () => {
  const plan = quickRoute("给我五幅画，从汹涌的海浪到湖面")!;
  const start = directedObservation(plan.stages[0]!.label)!;
  const end = directedObservation(plan.stages[2]!.label)!;
  assert.ok(start.test("浪头翻卷"));
  assert.ok(!start.test("火山在海岸上喷发"));
  assert.ok(end.test("平静湖面映出山脊"));
  assert.ok(!end.test("海浪拍岸"));
});
