import assert from "node:assert/strict";
import { test } from "node:test";
import { quickRoute } from "../../lib/quick-route";
import type { WebArtwork } from "../../lib/release-catalog";
import { refineRhythm, sceneWonder } from "../../lib/route-rhythm";

test("a quiet route can open out in scale without dropping pinned subjects", () => {
  const plan = quickRoute("来八幅画，从巨浪走到宁静的湖面。")!;
  plan.stages = plan.stages.map((stage, index) => ({
    ...stage, arousal:.25, wonder:index === 1 ? .85 : .26, valence:.55, tension:.15, intimacy:.42,
  }));
  const slot = (artworkId:string, stageIndex:number, evidence = ["motif:tree"]) =>
    ({ artworkId, stageIndex, evidence, score:.8, vectorScore:.6 });
  const route = [slot("a",0), slot("b",1), slot("c",2)];
  const alternative = slot("d",1);
  const artworkById = new Map<string, WebArtwork>();
  for (const { artworkId:id } of [...route, alternative]) {
    artworkById.set(id, { id, moodTags:[id === "d" ? "awe" : "calm"], emotionLabels:[] } as unknown as WebArtwork);
  }
  const pools = [[],[alternative],[]];
  assert.deepEqual(refineRhythm({ artworkById }, "慢慢看", plan, route, pools).map(x => x.artworkId), ["a","d","c"]);
  assert.equal(refineRhythm({ artworkById }, "只看《睡莲》", plan, route, pools), route);
  assert.equal(refineRhythm({ artworkById }, "慢慢看", plan, route, [[],[slot("d",1,[])],[]]), route);
  route[1]!.evidence.push("rule:anchor");
  assert.equal(refineRhythm({ artworkById }, "慢慢看", plan, route, pools), route);
});

test("wonder responds to verified scale and events, ignoring uncertain claims", () => {
  const view = (observation:string, imageUrl = "view") => sceneWonder({
    id:"w", imageUrl, visualEvidence:{ artworkId:"w", imagePath:"view", reviewer:"local-image-review",
      imageSha256:"sha256:"+"2".repeat(64), observation },
  } as unknown as WebArtwork, .5);
  assert.ok(view("陡峭山崖上有瀑布，远处峡谷延伸至远方。") > view("平坦草地，远处水平线。"));
  assert.equal(view("小河穿村而过，无法确认峡谷或瀑布。"), view("小河穿村而过。"));
  assert.equal(view("陡峭的峡谷。", "different"), .5);
});
