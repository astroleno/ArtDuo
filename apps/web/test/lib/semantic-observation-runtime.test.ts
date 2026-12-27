import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { LOCAL_SEMANTIC_MODEL, semanticFingerprint } from "@artduo/corpus/src/semantic-index";
import { loadSemanticIndex } from "@artduo/corpus/src/semantic-loader";
import { buildSemanticObservationIndex } from "@artduo/corpus/src/semantic-observation-index";
import { loadWebReleaseCatalog } from "../../lib/release-catalog";
import { exhibitionNarrativeInput } from "../../lib/exhibition-narrative-server";
import { curateExhibition, curationDirectory, readSavedCuration } from "../../lib/semantic-curator";
import { fallbackCurationIntent, selectForCurationStages } from "../../lib/semantic-selection";
import { visualPhraseRecall, WORD_BOUNDARY_SEGMENTATION } from "../../lib/visual-phrase-recall";
import { museumSemanticDocuments, OBSERVATION_SIDECAR_NAME, observationReleaseInput, runtimeObservationIndex } from "../../lib/semantic-observation-release";
import { checkReleaseObservation, observationProbeResult } from "../../../../scripts/check-release-observation";

test("the optional verified sidecar isolates query and archive identity and reloads only on file changes", async (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "artduo-observation-runtime-"));
  const onStatus = t.mock.method(console, "warn", () => {});
  try {
    const original = loadWebReleaseCatalog({ releaseVersion: "2026-11-19-open-gap-739" });
    const releaseDir = path.join(root, "release");
    mkdirSync(releaseDir);
    for (const name of ["visual-reviews.json", "public-media-manifest.json"]) copyFileSync(path.join(original.releaseDir, name), path.join(releaseDir, name));
    const catalog = { ...original, releaseDir };
    const sidecar = path.join(releaseDir, OBSERVATION_SIDECAR_NAME);
    const index = loadSemanticIndex({ manifestPath: catalog.manifestPath, manifest: catalog.manifest, artworks: museumSemanticDocuments(catalog) })!;
    const vector = [1, ...Array(383).fill(0)];
    const output = await buildSemanticObservationIndex(observationReleaseInput(catalog, index),
      { model: LOCAL_SEMANTIC_MODEL, embedDocuments: async texts => texts.map(() => vector) });
    const query = "想看一幅作品";
    const plan = fallbackCurationIntent(catalog, query);
    let intents = 0;
    const encoder = { model: LOCAL_SEMANTIC_MODEL, async dispose() {}, async embedDocuments() { return []; },
      async embedQueries(texts: string[]) { return texts.map(() => vector); } };
    const input = { catalog, query, rootDir: root, encoder, intentModel: "observation-runtime-fixture",
      stream: async function* (messages: Array<{ content: string }>) {
        if (!messages[0]!.content.includes("选画编辑")) { intents++; yield JSON.stringify(plan); return; }
        const id = /^  候选 .*?"id":"([^"]+)"/mu.exec(messages[1]!.content)?.[1];
        yield JSON.stringify({ stages: [{ stage: 0, artworkIds: [id] }] });
      } };
    assert.equal(runtimeObservationIndex(catalog), undefined);
    assert.equal(runtimeObservationIndex(catalog), undefined);
    const baseline = await curateExhibition(input);
    assert.equal(baseline.record.selectionVersion, 24);
    assert.deepEqual(baseline.record.degraded, []);
    assert.equal(baseline.record.observationChecksum, undefined);
    writeFileSync(sidecar, JSON.stringify(output));
    const loaded = runtimeObservationIndex(catalog)!;
    assert.equal(loaded.checksum, output.checksum);
    assert.equal(runtimeObservationIndex(catalog), loaded);
    const paired = await curateExhibition(input);
    assert.equal(paired.record.selectionVersion, 28);
    assert.equal(paired.record.wordBoundarySegmentation, WORD_BOUNDARY_SEGMENTATION);
    assert.equal(paired.record.observationChecksum, output.checksum);
    assert.deepEqual(paired.record.degraded, []);
    assert.notEqual(paired.curationId, baseline.curationId);
    assert.equal((await curateExhibition(input)).curationId, paired.curationId);
    assert.equal(intents, 2);
    writeFileSync(sidecar, JSON.stringify({ ...output, checksum: "f".repeat(64) }));
    assert.equal(runtimeObservationIndex(catalog), undefined);
    assert.equal((await curateExhibition(input)).curationId, baseline.curationId);
    assert.equal(intents, 2);
    assert.deepEqual(readSavedCuration(catalog, paired.curationId, query, root).assignments, paired.assignments);
    writeFileSync(sidecar, JSON.stringify(output));
    assert.equal(runtimeObservationIndex(catalog)?.checksum, output.checksum);
    assert.equal(runtimeObservationIndex(catalog)?.checksum, output.checksum);
    const log = (status: string, reason?: string) => ({ event: "semantic-observation-index", releaseVersion: catalog.releaseVersion, status, ...(reason ? { reason } : {}) });
    assert.deepEqual(onStatus.mock.calls.map(call => JSON.parse(call.arguments[0] as string)), [
      log("unavailable", "missing"), log("loaded"), log("unavailable", "damaged"), log("loaded"),
    ]);
    onStatus.mock.mockImplementation(() => { throw new Error("diagnostic log is unavailable"); });
    writeFileSync(sidecar, "{");
    assert.equal(runtimeObservationIndex(catalog), undefined);
    writeFileSync(sidecar, JSON.stringify(output));
    assert.equal(runtimeObservationIndex(catalog)?.checksum, output.checksum);
    onStatus.mock.mockImplementation(() => {});
    const invalid = { ...input, query: "想看一幅作品，慢一点", stream: async function* (messages: Array<{ content: string }>) {
      if (!messages[0]!.content.includes("选画编辑")) { intents++; yield JSON.stringify(plan); return; }
      yield "{}";
    } };
    const degradedInput = { ...invalid, encoder: { ...encoder, embedQueries: async () => { throw new Error("Local encoder fixture unavailable"); } } };
    const hashFallback = await curateExhibition(degradedInput);
    assert.equal(hashFallback.record.selectionVersion, 24);
    assert.equal(hashFallback.record.observationChecksum, undefined);
    assert.equal(hashFallback.record.retrievalModel, "local-hash-embedding-v1");
    assert.deepEqual(hashFallback.record.degraded, ["semantic-unavailable", "stage-choice-invalid"]);
    await curateExhibition(degradedInput);
    assert.equal(intents, 4);
    const observedFirst = await curateExhibition(invalid);
    const observedSecond = await curateExhibition(invalid);
    assert.equal(observedFirst.record.selectionVersion, 28);
    assert.equal(observedSecond.record.observationChecksum, output.checksum);
    assert.equal(intents, 6, "the two hash fallbacks did not cool down the observation key");
    assert.equal((await curateExhibition(invalid)).curationId, observedSecond.curationId);
    assert.equal(intents, 6);
    rmSync(sidecar);
    const museumFirst = await curateExhibition(invalid);
    assert.equal(museumFirst.record.selectionVersion, 24);
    const museumSecond = await curateExhibition(invalid);
    assert.equal(intents, 8, "the museum query has its own cooldown");
    assert.equal((await curateExhibition(invalid)).curationId, museumSecond.curationId);
    writeFileSync(sidecar, JSON.stringify(output));
    assert.equal((await curateExhibition(invalid)).curationId, observedSecond.curationId);
    assert.equal(intents, 8);

    const bytes = JSON.stringify(output);
    const expected = { releaseVersion: catalog.releaseVersion, fileSha256: semanticFingerprint(bytes), contentChecksum: output.checksum };
    const check = async (expectedInput = expected, semanticEncoder = encoder) => {
      const state = mkdtempSync(path.join(root, "probe-"));
      const previous = process.env.ARTDUO_STATE_DIR;
      process.env.ARTDUO_STATE_DIR = state;
      try { return await checkReleaseObservation(root, state, expectedInput, { catalog, encoder: semanticEncoder }); }
      finally {
        if (previous === undefined) delete process.env.ARTDUO_STATE_DIR;
        else process.env.ARTDUO_STATE_DIR = previous;
        rmSync(state, { recursive: true, force: true });
      }
    };
    assert.equal((await check()).reason, "verified");
    assert.equal((await check({ ...expected, releaseVersion: "expected-other-active-release" })).reason, "release-mismatch");
    assert.equal((await check({ ...expected, fileSha256: "a".repeat(64) })).reason, "file-sha-mismatch");
    assert.equal((await check({ ...expected, contentChecksum: "a".repeat(64) })).reason, "content-checksum-mismatch");
    const fallback = await check(expected, degradedInput.encoder);
    assert.equal(fallback.reason, "retrieval-fallback");
    assert.equal(fallback.actualSelectionVersion, 24);
    assert.equal(fallback.retrieval, "hash");
    rmSync(sidecar);
    assert.equal((await check()).reason, "missing");
    writeFileSync(sidecar, "{");
    assert.equal((await check()).reason, "damaged");
    const payload = { ...output.payload, provenance: { ...output.payload.provenance, releaseVersion: "other-sidecar-release" } };
    writeFileSync(sidecar, JSON.stringify({ checksum: semanticFingerprint(JSON.stringify(payload)), payload }));
    assert.equal((await check()).reason, "identity-mismatch");
    writeFileSync(sidecar, bytes);
    assert.equal((await check()).reason, "verified");
    // The first subject must not remove the destination from the catalog.
    for (const [wish, lakeAt] of [["给我五幅，先看海浪，再看安静的湖面。", -1], ["先看湖面，再看海浪", 0]] as const) {
      const trip = await curateExhibition({ catalog, query: wish, encoder, rootDir: root, intentModel: "local-lake" });
      const review = (at: number) => catalog.artworkById.get(trip.assignments.at(at)!.artworkId)!.visualEvidence!.observation;
      assert.equal(trip.record.localPlanVersion, lakeAt === 0 ? 3 : 2);
      const narrative = exhibitionNarrativeInput(catalog, trip);
      assert.equal(narrative.artworks.length, trip.assignments.length);
      assert.ok(!narrative.requirements?.subjects?.includes("sea"));
      assert.match(review(lakeAt), /湖面|湖水|湖岸|湖畔|湖泊/u);
      assert.match(review(lakeAt === 0 ? -1 : 0), /浪|波涛|翻卷|翻涌/u);
      assert.deepEqual((await curateExhibition({ catalog, query: wish, rootDir: root, curationId: trip.curationId })).assignments, trip.assignments);
    }
    const bridgeQuery = "想看画里的石桥，一幅";
    const bridgePlan = fallbackCurationIntent(catalog, bridgeQuery);
    const bridgeInput = { catalog, query: bridgeQuery, encoder, intentModel: "word-boundary-fixture" };
    const selectionInput = { catalog, query: bridgeQuery, plan: bridgePlan,
      semantic: { index, queries: bridgePlan.stages.map(() => vector) },
      rankingExperiment: { variant: "observation" as const, observationVectors: loaded.vectors } };
    const v25 = selectForCurationStages(selectionInput);
    const promoted = "smk-KMS3619";
    assert.ok(!v25.stagePools![0]!.some(candidate => candidate.artworkId === promoted));
    assert.ok(visualPhraseRecall(bridgeQuery, catalog.artworks).has(promoted));

    const ruleRoot = path.join(root, "boundary-rules");
    const rule = await curateExhibition({ ...bridgeInput, rootDir: ruleRoot });
    assert.equal(rule.record.selectionVersion, 28);
    assert.deepEqual(rule.record.degraded, ["intent-unavailable"]);
    // Without a model the new rule can still see both the bridge and its material.
    assert.equal(rule.assignments.length, 1);
    assert.match(catalog.artworkById.get(rule.assignments[0]!.artworkId)!.visualEvidence!.observation, /石桥|石拱桥|石砌.{0,4}桥/u);
    const { wordBoundarySegmentation: _, routeDesignVersion: _design, ...current } = rule.record;
    const legacy = { ...current, assignments:v25.assignments, selectionVersion: 25, degraded: [], intentModel: bridgeInput.intentModel };
    const legacyId = semanticFingerprint(JSON.stringify(legacy));
    const legacyRoot = path.join(root, "boundary-legacy");
    const directory = curationDirectory(legacyRoot);
    mkdirSync(directory, { recursive: true });
    writeFileSync(path.join(directory, `${legacyId}.json`), JSON.stringify(legacy));
    for (const selectionVersion of [26, 27]) {
      const previous = { ...rule.record, selectionVersion };
      const previousId = semanticFingerprint(JSON.stringify(previous));
      writeFileSync(path.join(directory, previousId + ".json"), JSON.stringify(previous));
      assert.deepEqual(readSavedCuration(catalog, previousId, rule.record.query, legacyRoot).assignments, rule.assignments);
    }
    const restored = await curateExhibition({ ...bridgeInput, rootDir: legacyRoot, curationId: legacyId });
    assert.equal(restored.record.selectionVersion, 25);
    assert.deepEqual(restored.assignments, v25.assignments);
    assert.deepEqual(observationProbeResult(restored, output.checksum, 1), {
      ok: false, actualSelectionVersion: 25, retrieval: "observation", reason: "selection-version-mismatch",
    });
    const oldLookup = semanticFingerprint(JSON.stringify({ recipe: legacy.recipeVersion, selectionVersion: 25,
      narrativeVersion: legacy.narrativeVersion, visualEvidenceVersion: legacy.visualEvidenceVersion, appearanceVersion: legacy.appearanceVersion,
      release: legacy.releaseVersion, query: legacy.query, intentModel: legacy.intentModel, indexChecksum: legacy.indexChecksum,
      observationChecksum: legacy.observationChecksum, unrecordedPlatePolicy: legacy.unrecordedPlatePolicy }));
    writeFileSync(path.join(directory, `request-${oldLookup}.json`), JSON.stringify(legacyId));
    const fresh = await curateExhibition({ ...bridgeInput, rootDir: legacyRoot });
    assert.equal(fresh.record.selectionVersion, 28);
    assert.notEqual(fresh.curationId, legacyId);

    for (const mode of ["accepted", "invalid", "timeout"] as const) {
      let reranks = 0;
      let prompt = "";
      const modeInput: Parameters<typeof curateExhibition>[0] = { ...bridgeInput, rootDir: path.join(root, `boundary-${mode}`),
        stageChoiceTimeoutMs: mode === "timeout" ? 15 : 1000,
        stream: async function* (messages) {
          if (!messages[0]!.content.includes("选画编辑")) { yield JSON.stringify(bridgePlan); return; }
          reranks++;
          prompt = messages[1]!.content;
          if (mode === "timeout") await new Promise(resolve => setTimeout(resolve, 35));
          yield JSON.stringify({ stages: [{ stage: 0, artworkIds: [mode === "invalid" ? "outside-stage-pool" : promoted] }] });
        } };
      const result = await curateExhibition(modeInput);
      assert.equal(reranks, 1);
      assert.match(prompt, /"id":"smk-KMS3619"/u);
      assert.equal(result.record.selectionVersion, 28);
      if (mode === "accepted") {
        assert.deepEqual(result.assignments.map(row => row.artworkId), [promoted]);
        assert.deepEqual(result.record.degraded, []);
        assert.equal((await curateExhibition(modeInput)).curationId, result.curationId);
        assert.equal(reranks, 1);
      } else {
        assert.deepEqual(result.assignments, rule.assignments);
        assert.deepEqual(result.record.degraded, [mode === "invalid" ? "stage-choice-invalid" : "stage-choice-unavailable"]);
      }
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});
