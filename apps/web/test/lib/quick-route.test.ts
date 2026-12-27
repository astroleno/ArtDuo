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
  assert.ok(!end.test("河口平静水面上有多艘帆船。"));
  assert.ok(directedObservation("安静的水面")!.test("河口平静水面上有多艘帆船。"));
  assert.match(plan.stages[2]!.query, /lake/);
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
  const rigging = reviewed("船上有桅杆和交错的绳索。");
  const swell = reviewed("巨浪向细长船只卷起。");
  assert.match(partialMatchNotice("我想看有桅杆和飞鸟的画", [rigging])!, /桅杆.*飞鸟/u);
  assert.match(partialMatchNotice("我想看有桅杆和船帆的画", [rigging])!, /桅杆.*船帆/u);
  assert.equal(partialMatchNotice("从桅杆转向海浪", [rigging, swell]), undefined);
  assert.equal(directedObservation("巨浪")!.test("海边有几层白色浪花"), false);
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

test("a complete two-stop wish is local, extra requirements still use the planner", () => {
  const journey = quickRoute("给我五幅，先看海浪，再看安静的湖面。")!;
  assert.equal(journey.artworkCount, 5);
  assert.deepEqual(journey.stages.map(s => s.label), ["海浪", "沿着水岸", "安静的湖面"]);
  assert.equal(quickRoute("先看喧闹的人群，然后看安静的画面")?.pace, "slow");
  for (const query of ["海浪之后是湖面", "先看海浪再看它", "先看夜色，然后看海浪或湖面", "先看夜色，再看清晨的花", "先看海浪，再看湖面，最后看夕阳", "先看海浪，再看湖面不要人", "先看夜晚，再看月夜", "先看两幅海浪，再看一幅湖面"]) {
    assert.equal(quickRoute(query), undefined, query);
  }
});

test("distinguish leading, pulling and riding and avoid reading arrangements into portraits", () => {
  const find = (query: string, observation: string, stillLife = "unknown") => visualMotifs(query)({
    id: "horse", imageUrl: "a", visualEvidence: {
      reviewer: "local-image-review", artworkId: "horse", imagePath: "a", imageSha256: "sha256:" + "a".repeat(64),
      observation, facts: { stillLife },
    },
  } as unknown as WebArtwork);
  assert.deepEqual(find("想看跳舞的人", "两人面对面，一人高举手臂。"), []);
  assert.deepEqual(find("想看奔跑的人", "男子起舞，旁边有几个人奏乐。"), []);
  assert.deepEqual(find("有人奔跑或舞动", "三人围鼓起舞。"), ["gesture"]);
  const query = "想看马车或牵马";
  assert.deepEqual(find(query, "人物牵着一匹白马。"), ["leading-horse"]);
  assert.deepEqual(find(query, "画中两匹马拉着车。"), ["carriage"]);
  assert.deepEqual(find(query, "骑马的人身旁疑似马车。"), []);
  assert.deepEqual(find("摆放的物件", "人物手持小物件，背景树木排列整齐。"), ["still-life"]);
  assert.ok(find("摆放的物件", "苹果散落在盘子旁。", "present").includes("arrangement"));
  assert.deepEqual(find("只看桅杆", "右方帆船在远处。"), []);
  assert.deepEqual(find("几幅能看见船帆或桅杆的画", "船桅和绳索交错。"), ["mast"]);
  assert.deepEqual(find("我想看船帆和桅杆", "桅杆和船帆交错。"), ["sail", "mast"]);
  assert.deepEqual(find("我想看船帆和桅杆", "前方桅杆上系着绳索。"), ["mast"]);
  assert.deepEqual(find("我想看巨浪", "前景多层白色浪花与浅色沙滩。"), []);
  assert.deepEqual(find("我想看群山", "窗洞里露出远山。"), []);
  assert.deepEqual(find("我想看高山", "远处一座山顶。"), []);
  assert.deepEqual(find("想看牛群", "小路旁一头牛在吃草。"), []);
  assert.deepEqual(find("要有飞鸟", "岩石上站着两只水鸟。"), []);
  assert.deepEqual(find("想看浪花", "金色衣袍向上翻卷。"), []);
  assert.deepEqual(find("想看衣褶", "衣袖没有可辨的衣褶。"), []);
});
