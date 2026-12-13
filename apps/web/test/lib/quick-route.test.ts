import assert from "node:assert/strict";
import { test } from "node:test";
import { quickRoute, directedObservation } from "../../lib/quick-route";
import { partialMatchNotice, visualMotifs } from "../../lib/visual-motifs";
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

test("distinguish a single scene from separate works, alternatives and exclusions", () => {
  const reviewed = (observation: string) => ({ id:"a", imageUrl:"test", visualEvidence:{
    reviewer:"local-image-review", artworkId:"a", imagePath:"test", imageSha256:"sha256:"+"a".repeat(64), observation,
  } } as unknown as WebArtwork);
  const snow = reviewed("白雪覆盖小路。");
  const mill = reviewed("风车立在村口。");
  const question = "能不能看雪地里的风车？";
  assert.match(partialMatchNotice(question, [snow, mill])!, /不同作品/);
  assert.match(partialMatchNotice(question, [snow])!, /没能确认风车/);
  assert.equal(partialMatchNotice(question, [reviewed("风车旁铺满积雪。")]), undefined);
  for (const input of ["先看风车再看雪地", "雪地或风车", "不要雪地，想看风车", "雪山", "两间房屋"]) {
    assert.equal(partialMatchNotice(input, [snow, mill]), undefined);
  }
  assert.deepEqual(visualMotifs("室内桌旁坐着的人")(reviewed("人物端坐在室内餐桌旁。")).sort(), ["inside","sitting","table"]);
});

test("a shape that cannot be identified is not a mast, and shade is not proof of a tree's shadow", () => {
  const reviewed = (observation: string) => ({ id:"a", imageUrl:"test", visualEvidence:{
    reviewer:"local-image-review", artworkId:"a", imagePath:"test", imageSha256:"sha256:"+"a".repeat(64), observation,
  } } as unknown as WebArtwork);
  const sails = visualMotifs("船帆或桅杆");
  assert.deepEqual(sails(reviewed("远处水面桅杆状形不足以确认是否为船。")), []);
  assert.deepEqual(sails(reviewed("近处有三艘白帆小船。")), ["sail"]);
  const shadow = visualMotifs("树影");
  assert.deepEqual(shadow(reviewed("树荫下有两个人。")), []);
  assert.deepEqual(shadow(reviewed("水面映出树干。")), ["tree-shadow"]);
});

test("prefer a verified relationship over independent details in the same painting", () => {
  const cues = visualMotifs("想找树木和水面倒影");
  const score = (observation: string, unavailable = false) => {
    const work = { id:"a", imageUrl:"test", visualEvidenceUnavailable:unavailable, visualEvidence:{
      reviewer:"local-image-review", artworkId:"a", imagePath:"test", imageSha256:"sha256:"+"a".repeat(64), observation,
    } } as unknown as WebArtwork;
    return cues.strength(work, cues(work));
  };
  assert.ok(score("池塘映出树木的倒影。") > score("左侧树木，桥下有人物的倒影。"));
  assert.equal(score("池塘映出树木的倒影。", true), 0);
});
