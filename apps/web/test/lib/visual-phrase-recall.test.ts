import assert from "node:assert/strict";
import test from "node:test";
import { visualPhraseRecall } from "../../scripts/visual-phrase-recall";
import { summarizeRecallMisses } from "../../scripts/stage-holdout-universe";
import type { WebArtwork } from "../../lib/release-catalog";

function artwork(id: string, observation: string, overrides: Partial<WebArtwork> = {}): WebArtwork {
  return { id, imageUrl: `/${id}.jpg`, visualEvidence: { artworkId: id, imagePath: `/${id}.jpg`, reviewer: "local-image-review",
    imageSha256: `sha256:${"a".repeat(64)}`, observation }, ...overrides } as WebArtwork;
}

test("experimental phrase scoring uses bound observations and rejects negative or uncertain sightings", () => {
  const works = [
    artwork("yes", "遮雨的油纸伞和木栅栏。"),
    artwork("denied", "墙边没有油纸伞。"),
    artwork("uncertain", "无法辨认是否有油纸伞。"),
    artwork("wrong-image", "墙边挂着油纸伞。", { imageUrl: "/other.jpg" }),
    artwork("unverified", "墙边挂着油纸伞。", { visualEvidenceUnavailable: true }),
    ...Array.from({ length: 45 }, (_, index) => artwork(`filler-${index}`, "一片湖面和树林。")),
  ];
  assert.deepEqual([...visualPhraseRecall("想看画里的油纸伞", works)], [["yes", .20]]);
  assert.deepEqual([...visualPhraseRecall("想看画里没有油纸伞", works)], []);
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
