import assert from "node:assert/strict";
import test from "node:test";
import { parseViewingIntent } from "../../lib/viewing-intent";
import { visualPhraseRecall } from "../../lib/visual-phrase-recall";
import { summarizeRecallMisses } from "../../scripts/stage-holdout-universe";
import { loadWebReleaseCatalog, type WebArtwork } from "../../lib/release-catalog";
import { fallbackCurationIntent, selectForCurationStages, type RankedStages } from "../../lib/semantic-selection";
import { loadSemanticIndex } from "@artduo/corpus/src/semantic-loader";
import { museumSemanticDocuments } from "../../lib/semantic-observation-release";

function artwork(id: string, observation: string, overrides: Partial<WebArtwork> = {}): WebArtwork {
  return { id, imageUrl: `/${id}.jpg`, visualEvidence: { artworkId: id, imagePath: `/${id}.jpg`, reviewer: "local-image-review",
    imageSha256: `sha256:${"a".repeat(64)}`, observation }, ...overrides } as WebArtwork;
}

test("experimental phrase scoring uses bound observations and rejects negative or uncertain sightings", () => {
  const works = [
    artwork("yes", "遮雨的油纸伞和木栅栏。"),
    artwork("denied", "墙边没有油纸伞。"),
    artwork("not-seen", "画里看不到油纸伞。"),
    artwork("not-visible", "画中看不见油纸伞。"),
    artwork("uncertain", "无法辨认是否有油纸伞。"),
    artwork("wrong-image", "墙边挂着油纸伞。", { imageUrl: "/other.jpg" }),
    artwork("unverified", "墙边挂着油纸伞。", { visualEvidenceUnavailable: true }),
    ...Array.from({ length: 45 }, (_, index) => artwork(`filler-${index}`, "一片湖面和树林。")),
  ];
  assert.deepEqual([...visualPhraseRecall("想看画里的油纸伞", works)], [["yes", .20]]);
  assert.deepEqual([...visualPhraseRecall("想看画里没有油纸伞", works)], []);
  assert.deepEqual([...visualPhraseRecall("画里看不到油纸伞", works)], []);
  assert.deepEqual([...visualPhraseRecall("画中看不见油纸伞", works)], []);
  assert.deepEqual([...visualPhraseRecall("我不想看油纸伞", works)], []);
  assert.deepEqual([...visualPhraseRecall("我想看自己像油纸伞一样", works)], []);
});

test("recall diagnostics attribute misses to the stage gate, ranking, shortlist and absent pools", () => {
  const ranking = ["merge", "other-a", "other-b", "other-c", "other-d", "hit", "below"].map(artworkId => ({ artworkId, score: 1 }));
  const allowed = new Set(["merge", "hit", "below", "not-ranked"]);
  const stage = { caseId: "synthetic", stratum: "visual", stageIndex: 0, requested: true, pool: ["hit"], reference: [], allowed };
  const labels = new Map([["synthetic", new Map(["merge", "hit", "below", "not-ranked", "disallowed"].map(id => [id, "positive" as const]))]]);
  const result = summarizeRecallMisses([stage, { ...stage, stageIndex: 1, pool: [] },
    { ...stage, stageIndex: 2, requested: false, pool: [] }], labels, new Map([["synthetic", [ranking, ranking]]]));
  assert.deepEqual(result.strata.visual, { returned: 1, "hard-ineligible": 2, "stage-fit-filtered": 1,
    "rank-beyond-six": 1, "shortlist-merge": 1, "no-active-pool": 4 });
  assert.deepEqual(result.rows.map(row => row.stageIndex), [0, 1]);
  assert.equal(result.unrequestedStages, 1);
  assert.equal(Object.values(result.strata.visual!).reduce((total, count) => total + count, 0), 10);
});

test("compound words can match across segment boundaries but cannot cross a function word or split a word", () => {
  const works = [
    artwork("waves", "白色浪花拍在岩石上。"),
    artwork("flowers", "人物被瓶罐、盆花和书画陈设环绕。"),
    artwork("canvas", "淡粉灰天空下是湖面；四周留有未上色的画布边。"),
    artwork("umbrella", "屋檐下有一把油纸伞。"),
    artwork("paper", "油，纸，伞分别放在案板上。"),
    ...Array.from({ length: 60 }, (_, index) => artwork(`filler-${index}`, "一片静水和树林。")),
  ];
  assert.deepEqual([...visualPhraseRecall("想看六幅波浪冲起来的画，看浪花和冲击感", works)], [["waves", .16]]);
  assert.deepEqual([...visualPhraseRecall("想看六幅适合停下来细看的画，留意摆放的物件。", works)], []);
  assert.deepEqual([...visualPhraseRecall("想看画里的油纸伞", works)], [["umbrella", .20]]);
  assert.deepEqual([...visualPhraseRecall("想看画里的盆花和装饰", works)], [["flowers", .16]]);
});

test("word-boundary pool scoring admits a new model choice without changing the rule route or afterglow shortlist", () => {
  const catalog = loadWebReleaseCatalog({ releaseVersion: "2026-11-19-open-gap-739" });
  const index = loadSemanticIndex({ manifestPath: catalog.manifestPath, manifest: catalog.manifest, artworks: museumSemanticDocuments(catalog) })!;
  const query = "想看六幅作品";
  const plan = fallbackCurationIntent(catalog, query);
  const vector = index.records[0]!.vector;
  const input = { catalog, query, plan, semantic: { index, queries: plan.stages.map(() => vector) },
    rankingExperiment: { variant: "observation" as const, observationVectors: new Map([[index.records[0]!.artworkId, vector]]) } };
  let ranks: RankedStages = [];
  const baseline = selectForCurationStages({ ...input, onRankedStages: stages => { ranks = stages; } });
  const stage = baseline.assignments[0]!.stageIndex;
  const earlierPool = baseline.stagePools![stage]!;
  const known = new Set(earlierPool.map(row => row.artworkId));
  const newChoice = ranks[stage]!.find(row => !known.has(row.artworkId))!;
  const otherChoice = ranks[stage]!.find(row => !known.has(row.artworkId) && row.artworkId !== newChoice.artworkId)!;
  const boost = new Map([[newChoice.artworkId, .20], [otherChoice.artworkId, .20 + newChoice.score - otherChoice.score]]);
  let fullBoostedRanks: RankedStages = [];
  const variant = selectForCurationStages({ ...input, wordBoundaryPools: true, visualPhraseScores: boost,
    onRankedStages: stages => { fullBoostedRanks = stages; } });
  assert.deepEqual(variant.assignments, baseline.assignments);
  assert.deepEqual(variant.afterglowPools, baseline.stagePools);
  assert.ok(variant.stagePools![stage]!.some(candidate => candidate.artworkId === newChoice.artworkId));
  for (const [index, pool] of variant.stagePools!.entries()) {
    const assigned = new Set(baseline.assignments.filter(row => row.stageIndex === index).map(row => row.artworkId));
    const originalAnchors = baseline.stagePools![index]!.filter(row => assigned.has(row.artworkId)).map(row => row.artworkId);
    const fullSortSupplement = fullBoostedRanks[index]!.filter(row => !assigned.has(row.artworkId)).map(row => row.artworkId);
    assert.deepEqual(pool.map(row => row.artworkId), assigned.size ? [...originalAnchors, ...fullSortSupplement].slice(0, 6) : []);
  }
  assert.ok(variant.assignments.some((row, index) => index > 0 && row.stageIndex === variant.assignments[index - 1]!.stageIndex));
  assert.ok(variant.stagePools!.filter(pool => pool.some(row => row.artworkId === newChoice.artworkId)).length > 1);
});

test("visual compounds do not accidentally impose or exclude flowers in new shows", () => {
  for (const word of ["浪花", "烟花", "雪花", "火花"]) {
    assert.ok(!parseViewingIntent("想看"+word).subjects.includes("flowers"));
    assert.ok(!parseViewingIntent("不要"+word).excludedSubjects.includes("flowers"));
  }
  assert.ok(parseViewingIntent("想看浪花", [], {scopedFlowerSubject:false}).subjects.includes("flowers"));
  assert.ok(parseViewingIntent("想看一瓶花").subjects.includes("flowers"));
  const waves = parseViewingIntent("不要花，只想看浪花");
  assert.ok(waves.excludedSubjects.includes("flowers") && !waves.subjects.includes("flowers"));
});

test("only distinct details in the same verified work earn a joint match", () => {
  const works = [
    artwork("both", "小屋，旁边有一棵枯树。"),
    artwork("one", "房子和村舍。"),
    artwork("uncertain", "房屋，疑似有树林。"),
    artwork("stale", "房舍和树木。", {imageUrl:"/other.jpg"}),
  ];
  assert.deepEqual([...visualPhraseRecall("请挑三件有房屋和树木的画", works)], [["both", .26]]);
  assert.deepEqual([...visualPhraseRecall("想看房屋，不要树木", works)], []);
});
