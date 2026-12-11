import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { parseCurationIntentPlan } from "@artduo/contracts";
import { refineClosingTurn } from "../../lib/closing-turn";
import { loadWebReleaseCatalog } from "../../lib/release-catalog";

const rootDir = path.resolve(__dirname, "../../../..");
const catalog = loadWebReleaseCatalog({ rootDir, releaseVersion: "2026-11-19-open-gap-739" });
const plans = JSON.parse(readFileSync(path.join(__dirname, "../fixtures/stage-fit-plans.json"), "utf8"));
const query = Object.keys(plans).find(value => value.includes("offer"))!;
const plan = parseCurationIntentPlan(plans[query]);
const ids = ["cma-164466", "cma-152014", "artic-97292", "smk-KKS1960-741", "met-436927", "smk-KMS3827"];
const assignments = ids.map((artworkId, i) => ({ artworkId, stageIndex: [0, 1, 2, 2, 3, 3][i]!, score: 1, vectorScore: .8,
  evidence: i >= 4 ? ["stage-light:warm"] : [] }));
const candidate = { artworkId: "smk-KMS8654", score: .92, vectorScore: .79, evidence: ["stage-light:warm"] };
const pools = [[], [], [], [...assignments.slice(4), candidate]];
const args = { catalog, query, plan, assignments, pools };

test("repairs only the entrance and keeps the rest of the route and its evidence", () => {
  const result = refineClosingTurn(args)!;
  assert.deepEqual(result.map(w => w.artworkId), [...ids.slice(0, 4), candidate.artworkId, ids[5]]);
  assert.equal(result[4]!.stageIndex, 3);
  assert.deepEqual(result[4]!.evidence, ["stage-light:warm", "rule:closing-turn"]);
  assert.equal(assignments[4]!.artworkId, ids[4]);
  assert.equal(refineClosingTurn({ ...args, assignments: result }), undefined);
});

test("leaves pinned orders, unreviewed images and incompatible candidates alone", () => {
  assert.equal(refineClosingTurn({ ...args, query: "请按顺序观看" }), undefined);
  const artworkById = new Map(catalog.artworkById);
  artworkById.set(candidate.artworkId, { ...artworkById.get(candidate.artworkId)!, visualEvidenceUnavailable: true });
  assert.equal(refineClosingTurn({ ...args, catalog: { artworkById } }), undefined);
  for (const invalid of [{ ...candidate, evidence: [] }, { ...candidate, score: .5 }, { ...candidate, artworkId: ids[5]! }]) {
    assert.equal(refineClosingTurn({ ...args, pools: [[], [], [], [...assignments.slice(4), invalid]] }), undefined);
  }
});
