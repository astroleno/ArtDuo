import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { picturePosition, pictureRoute, savedPictureRoute } from "../../lib/picture-route";
import { confirmedObservation } from "../../lib/visual-motifs";
import { loadWebReleaseCatalog, type WebArtwork } from "../../lib/release-catalog";
import { materializeCurationSelection, routeRequirements } from "../../lib/semantic-selection";
import { parseViewingIntent } from "../../lib/viewing-intent";
import { curateExhibition } from "../../lib/semantic-curator";
import { exhibitionNarrativeInput } from "../../lib/exhibition-narrative-server";
import { LOCAL_SEMANTIC_MODEL } from "@artduo/corpus/src/semantic-index";

test("literal stops cover the full sentence and leave other requests to the planner", () => {
  const journey = pictureRoute("给我十一幅画，从海浪出发，慢慢走到月光。")!;
  assert.equal(journey.plan.artworkCount, 11);
  assert.equal(journey.plan.stages.at(-1)?.label, "月光");
  assert.equal(pictureRoute("我想看两件作品，先看雪景，再看静物")!.plan.artworkCount, 2);
  assert.equal(pictureRoute("给我一幅窗边读书的人")!.plan.artworkCount, 1);
  assert.equal(pictureRoute("请让我看３幅关于田野的画。")!.plan.artworkCount, 3);
  assert.equal(pictureRoute("我想看看三幅有船只的画")!.plan.stages[0]!.label, "船只");
  assert.equal(pictureRoute("从城市开始，逐渐走向田野。")!.plan.stages[2]!.label, "田野");
  assert.equal(pictureRoute("请选两幅能看到树影的作品")!.plan.artworkCount, 2);
  assert.equal(pictureRoute("石桥")!.plan.stages[0]!.label, "石桥");
  assert.equal(pictureRoute("给我三幅，画里有人在看书。")!.plan.stages[0]!.label, "看书的人");
  assert.equal(pictureRoute("来几幅画着飞鸟的作品吧。")!.plan.stages[0]!.label, "飞鸟");
  assert.equal(pictureRoute("能给我看看画里有船帆的作品吗？")!.plan.stages[0]!.label, "船帆");
  assert.equal(pictureRoute("小狗的画，三幅就好。")!.plan.artworkCount, 3);
  assert.equal(pictureRoute("先看月光，再看海浪，一共五幅")!.plan.artworkCount, 5);
  for (const q of ["能不能带我从海浪慢慢走到月光？", "能先看海浪，然后再看月光吗？", "海浪，然后是月光", "海浪看完再去看月光"]) {
    const stops = pictureRoute(q)!.plan.stages;
    assert.deepEqual([stops[0]!.label, stops[2]!.label], ["海浪", "月光"], q);
  }
  for (const wish of ["给我一幅，先看海浪再看月光", "先看海浪和月亮再看湖面", "先看月光再看月亮", "莫奈的湖面",
    "有没有月亮的画，不要人物？", "没有月亮的画", "请问有没有莫奈的画？", "三幅室内，两幅就好",
    "从安静读书的人，到跳舞的人", "先来几幅帆船，再看两幅街道", "能不能不看月亮？", "请给我四幅没有船的海浪",
    "先看两件树林，再看海浪", "给我海浪，不要人物", "来幅静物，但只看版画", "先看海浪再看静物，最后看花朵",
    "先看海浪再看《月亮》", "不想看海浪", "先看海浪再看它", "我想看十三幅室内", "给我一幅中有海浪和月光的画",
    "请选有睡莲但没有桥的画", "带我看看宁静的城市", "三幅版画，先看花瓶再看日落", "《石桥》", "我要莫奈的睡莲"]) {
    assert.equal(pictureRoute(wish), undefined, wish);
  }
  assert.equal(savedPictureRoute("先看月光再看海浪", 2), undefined);
  assert.throws(() => savedPictureRoute("先看月光再看它", 3));
  const intent = parseViewingIntent("海浪和月光，每一幅都要有花朵，不要有船");
  const shared = routeRequirements("先看海浪，再看月光", intent, journey).shared;
  assert.deepEqual(shared.subjects, ["flowers"]);
  assert.deepEqual(shared.excludedSubjects, ["boats"]);
  const lilies = pictureRoute("先看睡莲再看跳舞的人")!;
  const lilyIntent = parseViewingIntent("睡莲和人物，不要建筑");
  assert.deepEqual(routeRequirements("", lilyIntent, lilies).shared.subjects, []);
  assert.deepEqual(routeRequirements("", lilyIntent, lilies).shared.excludedSubjects, ["architecture"]);
});

test("a broad neighbour, uncertain detail or review of another file cannot satisfy a literal request", () => {
  const work = (observation: string, imagePath = "a") => ({ id: "a", imageUrl: "a", visualEvidence: {
    reviewer: "local-image-review", artworkId: "a", imagePath, imageSha256: "sha256:" + "a".repeat(64),
    observation, facts: { boats: "present", people: "present", sea: "absent" },
  } }) as unknown as WebArtwork;
  const mast = pictureRoute("我想看桅杆")!;
  for (const observation of ["帆船在河面上。", "那可能是桅杆。", "桅杆未必可见。", "帆船，远处没有桅杆。", "看似桅杆。",
    "未见船帆，桅杆或飞鸟。", "无桅杆。", "无法确定是否有船，桅杆和水手。"]) {
    assert.equal(picturePosition(mast, work(observation)), undefined, observation);
  }
  assert.equal(picturePosition(mast, work("帆船上竖着桅杆。", "b")), undefined);
  assert.equal(picturePosition(pictureRoute("想看海浪")!, work("海浪")), undefined);
  assert.equal(picturePosition(pictureRoute("想看飞鸟")!, work("小天使飞翔，树梢停着鸟。")), undefined);
  assert.equal(picturePosition(pictureRoute("想看飞鸟")!, work("上方有公鸡与蓝鸟装饰。")), undefined);
  assert.equal(picturePosition(pictureRoute("想看一幅窗边读书的人")!, work("人坐在窗边，右侧书架。")), undefined);
  assert.equal(picturePosition(mast, work("背景不能确认，船上的桅杆向右倾斜。")), 1);
  assert.equal(picturePosition(mast, work("未见白帆；桅杆向左倾斜。")), 1);
  assert.equal(picturePosition(pictureRoute("白马")!, work("浅色马匹站在树旁。")), undefined);
  assert.equal(picturePosition(pictureRoute("想看骑马的人")!, work("广场上有骑马雕像。")), undefined);
  assert.equal(picturePosition(pictureRoute("想看下雨")!, work("雨天的街道上有伞。")), undefined);
  assert.equal(picturePosition(pictureRoute("雨天")!, work("女子手持遮阳伞。")), undefined);
  assert.equal(picturePosition(pictureRoute("雨天")!, work("远方出现灰色雨幕。")), 1);
  assert.equal(picturePosition(pictureRoute("小船")!, work("巨大的帆船驶来。")), undefined);
});

test("opening questions preserve positive requirements and later exclusions in both planners", async () => {
  const catalog = loadWebReleaseCatalog({ releaseVersion: "2026-11-19-open-gap-739" });
  const rootDir = mkdtempSync(path.join(os.tmpdir(), "artduo-questions-"));
  try {
    for (const [query, subject, avoid] of [
      ["有没有月亮的画，不要人物？", "moon", "people"],
      ["请问，有没有三幅静物，画里不要有花？", "stillLife", "flowers"],
    ] as const) {
      assert.equal(pictureRoute(query), undefined);
      const intent = parseViewingIntent(query);
      assert.deepEqual(intent.subjects, [subject]);
      assert.deepEqual(intent.excludedSubjects, [avoid]);
      const legacy = parseViewingIntent(query, [], { scopedQuestions: false });
      assert.ok(legacy.excludedSubjects.includes(subject));
      const fresh = await curateExhibition({ catalog, query, rootDir, stream: async function* () { yield ""; },
        encoder: { model: LOCAL_SEMANTIC_MODEL, async dispose() {}, embedDocuments: async () => [],
          embedQueries: async () => { throw new Error("encoder offline"); } } });
      assert.equal(fresh.record.visualTermsVersion, 2);
      // Of the six works tagged moon, none is confirmed free of people.
      // An unconfirmed absence must not make a work eligible.
      if (subject === "moon") assert.equal(fresh.assignments.length, 0);
      else assert.equal(fresh.assignments.length, 3);
      assert.ok(fresh.assignments.every(entry => entry.artworkId !== "smk-KMS3983"));
      const saved = await curateExhibition({ catalog, rootDir, query, curationId: fresh.curationId });
      assert.deepEqual(saved.assignments, fresh.assignments);
      const guide = exhibitionNarrativeInput(catalog, saved);
      assert.deepEqual(guide.requirements?.subjects, [subject]);
      assert.deepEqual(guide.requirements?.excludedSubjects, [avoid]);
      assert.equal(guide.query, query.normalize("NFKC"));
    }
  } finally { rmSync(rootDir, { recursive: true, force: true }); }
  assert.deepEqual(parseViewingIntent("请问有没有没有月亮的画？").excludedSubjects, ["moon"]);
  assert.deepEqual(parseViewingIntent("没有月亮的画").excludedSubjects, ["moon"]);
  assert.deepEqual(parseViewingIntent("有没有《月亮》？").artworkTitles, ["月亮"]);
  for (const [question, subject] of [["有没有没人的街道？", "architecture"], ["请问这儿有没有三幅没有人的月景？", "moon"],
    ["想看没有人的树林", "forest"], ["不知道有没有月色的画，不要人物", "moon"]] as const) {
    const intent = parseViewingIntent(question);
    assert.deepEqual(intent.subjects, [subject], question);
    assert.deepEqual(intent.excludedSubjects, ["people"], question);
  }
  for (const prefix of ["有没有", "请问这里有没有", "我想知道有没有", "不知道有没有", "能告诉我有没有", "请问，有没有三幅"]) {
    for (const [scene, subject] of [["月亮", "moon"], ["海浪", "sea"], ["森林", "forest"], ["静物", "stillLife"]] as const) {
      for (const clause of [scene + "但没有人的画", "没人的" + scene, scene + "的画，不要人", "没有人的" + scene]) {
        const q = prefix + clause + "？";
        const intent = parseViewingIntent(q);
        assert.deepEqual(intent.subjects, [subject], q);
        assert.deepEqual(intent.excludedSubjects, ["people"], q);
      }
    }
  }
  assert.deepEqual(parseViewingIntent("我经过一条没人的街道，想看静物").excludedSubjects, []);
  assert.deepEqual(parseViewingIntent("希望没有人打扰我，想看月光").excludedSubjects, []);
  assert.deepEqual(parseViewingIntent("给我看《有没有人的街道》").artworkTitles, ["有没有人的街道"]);
});

test("fresh, saved and narrated routes enforce the same two stops in either order", async () => {
  const catalog = loadWebReleaseCatalog({ releaseVersion: "2026-11-19-open-gap-739" });
  const waves = catalog.artworkById.get("smk-KMS3983")!;
  const mountain = catalog.artworkById.get("met-439122")!;
  assert.equal(picturePosition(pictureRoute("给我三幅巨浪")!, waves), undefined);
  assert.equal(picturePosition(pictureRoute("海浪")!, waves), 1);
  assert.equal(picturePosition(pictureRoute("巨浪")!, catalog.artworkById.get("met-45434")!), 1);
  for (const label of ["高山", "群山", "山峰"]) assert.equal(picturePosition(pictureRoute(label)!, mountain), undefined);
  assert.equal(picturePosition(pictureRoute("远山")!, mountain), 1);
  const range = pictureRoute("请给我十幅群山的画")!;
  assert.equal(picturePosition(range, catalog.artworkById.get("smithsonian_asian-fsg_F1907.641")!), undefined, "layered ink describes the mark, not a group of mountains");
  assert.equal(picturePosition(range, catalog.artworkById.get("rijksmuseum-200116901")!), 1, "layered peaks");
  const rootDir = mkdtempSync(path.join(os.tmpdir(), "artduo-pictures-"));
  let calls = 0;
  const encoder = { model: LOCAL_SEMANTIC_MODEL, async dispose() {}, embedDocuments: async () => [],
    embedQueries: async (texts: string[]) => texts.map(() => [1, ...Array(383).fill(0)]) };
  try {
    for (const [a, b] of [["海浪", "月光"], ["树林", "海浪"], ["花朵", "雪景"], ["室内", "远山"], ["帆船", "静物"]]) {
      for (const [from, to] of [[a, b], [b, a]]) {
        const query = "给我五幅，先看" + from + "，再看" + to + "。";
        const input = { query, catalog, rootDir, encoder, stream: async function* () { calls++; yield ""; } };
        const trip = await curateExhibition(input);
        assert.equal(trip.record.localPlanVersion, 3, query);
        assert.equal(trip.assignments.length, 5, query);
        assert.equal(new Set(trip.assignments.map(row => row.artworkId)).size, 5);
        const route = pictureRoute(query)!;
        const positions = trip.search.results.map(({ artwork }) => picturePosition(route, artwork));
        assert.equal(positions[0], 0, query);
        assert.equal(positions.at(-1), 2, query);
        assert.deepEqual(positions, positions.slice().sort(), query);
        const saved = await curateExhibition({ ...input, curationId: trip.curationId });
        assert.deepEqual(saved.assignments, trip.assignments);
        assert.equal(exhibitionNarrativeInput(catalog, saved).artworks.length, 5);
        const swapped = trip.assignments.map((item, index) => ({ ...item, artworkId: trip.assignments.at(-1 - index)!.artworkId }));
        assert.throws(() => materializeCurationSelection(catalog, query, trip.record.plan, swapped, trip.search.model, trip.search.dimensions, {}, route));
        assert.throws(() => exhibitionNarrativeInput(catalog, { ...saved, assignments: swapped }));
      }
    }
    const moonRequest = "请问有没有三幅有月亮的画？";
    const moon = await curateExhibition({ query: moonRequest, rootDir, catalog, encoder });
    assert.equal(moon.assignments.length, 3);
    const replay = await curateExhibition({ query: moon.record.query, rootDir, catalog, curationId: moon.curationId });
    assert.deepEqual(replay.assignments, moon.assignments);
    const moonGuide = exhibitionNarrativeInput(catalog, replay);
    assert.ok(moonGuide.requirements?.subjects.includes("moon"));
    assert.ok(!moonGuide.requirements?.excludedSubjects.includes("moon"));
    assert.ok(moonGuide.query.includes("有没有三幅有月亮的画"));
    const query = "我想看十二幅有桅杆的画";
    const birds = await curateExhibition({ query: "给我三幅有飞鸟的画", rootDir, catalog, encoder });
    assert.equal(birds.assignments.length, 3);
    const savedBirds = await curateExhibition({ query: birds.record.query, rootDir, catalog, curationId: birds.curationId });
    assert.deepEqual(savedBirds.assignments, birds.assignments);
    for (const work of exhibitionNarrativeInput(catalog, savedBirds).artworks) {
      assert.match(work.visualObservation!.text, /飞鸟|飞雁/u);
    }
    const fallback = await curateExhibition({ query, rootDir, catalog,
      encoder: { ...encoder, embedQueries: async () => { throw new Error("encoder offline"); } } });
    assert.ok(fallback.record.degraded.includes("semantic-unavailable"));
    assert.ok(fallback.assignments.length > 0);
    for (const result of fallback.search.results) assert.match(confirmedObservation(result.artwork), /桅杆|船桅|[双三]桅|桅帆/u);
    assert.equal(calls, 0);
  } finally {
    rmSync(rootDir, { recursive: true, force: true });
  }
});
