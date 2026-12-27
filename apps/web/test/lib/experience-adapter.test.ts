import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { parseCurationIntentPlan } from "@artduo/contracts";

import { buildCurationNarrative } from "../../lib/curation-narrative";
import { buildExperienceSnapshot } from "../../lib/experience-adapter";
import { loadWebReleaseCatalog, type ExperienceArtworkRecord, type WebArtwork, type WebReleaseCatalog, type WebSearchResult } from "../../lib/release-catalog";
import { materializeCurationSelection } from "../../lib/semantic-selection";

function artwork(id: string, title = `Work ${id}`): WebArtwork {
  return {
    id, title, artistDisplayName: "Anonymous", yearLabel: "1900", medium: "Oil on canvas",
    moodTags: ["quiet", "contemplation"], colorTags: ["blue"], subjectTags: ["night"], compositionTags: ["centered"],
    emotionLabels: ["serenity"], keywordBoosts: ["quiet"], searchText: `${title} quiet moon blue`, grade: "A", gradeLabel: "director-focus",
    motionProfile: "static", sceneAffinity: { sceneTypes: [], paletteModes: [], spatialModes: [], transitionTags: [] },
    imageUrl: `/artduo-artwork/${id}`, imageUrlFull: `/artduo-artwork/${id}?variant=full`, detailHref: `/artwork/${id}`,
  };
}

function record(id: string, title: string): ExperienceArtworkRecord {
  return {
    id,
    source: "met",
    metadata: {
      title, artistDisplayName: "Anonymous", yearLabel: "1900", medium: "Oil on canvas", culture: undefined,
      department: "European Paintings", dimensions: "50 × 60 cm", creditLine: undefined, objectUrl: undefined,
      sourceApiUrl: undefined, descriptionRaw: undefined, descriptionClean: `A quiet view in ${title}.`, storySnippet: undefined,
      moodTags: ["quiet"], colorTags: ["blue"], subjectTags: ["night"], compositionTags: ["centered"],
    },
    media: { sourceAssetFingerprint: `fp-${id}`, imageUrlPreview: `https://example.test/${id}.jpg`, imageUrlFull: `https://example.test/${id}-full.jpg`, aspectRatioHint: "landscape", hasMotionAsset: false },
    presentation: { grade: "A", gradeLabel: "director-focus", motionProfile: "static", sceneAffinity: { sceneTypes: [], paletteModes: [], spatialModes: [], transitionTags: [] } },
  } as ExperienceArtworkRecord;
}

function fixture(count: number, missingLast = false) {
  const results = Array.from({ length: count }, (_, index) => {
    const id = `work-${index + 1}`;
    return {
      rank: index + 1, vectorScore: 0.9 - index * 0.01, lexicalScore: 0.8, combinedScore: 0.85 - index * 0.01,
      matchedTokens: ["quiet", "moon"], artwork: artwork(id, index === 0 ? "A Very Long English Title for a Quiet Night" : `Work ${index + 1}`),
    };
  });
  const recordById = new Map(results.slice(0, missingLast ? -1 : undefined).map(({ artwork: item }) => [item.id, record(item.id, item.title)]));
  const catalog = {
    releaseVersion: "release-test",
    artworks: results.map(result => result.artwork),
    artworkRecordById: recordById,
    backgroundSceneRecordById: new Map(),
  } as unknown as WebReleaseCatalog;
  const search: WebSearchResult = { query: "quiet moonlight", normalizedQuery: "quiet moonlight", model: "test", dimensions: 1, results };
  const narrative = buildCurationNarrative(search);
  return { catalog, search, narrative, route: [] };
}

test("experience adapter preserves 0, 1, 5 and 12 result counts with dynamic stages", () => {
  for (const count of [0, 1, 5, 12]) {
    const input = fixture(count);
    const snapshot = buildExperienceSnapshot({ query: input.search.query, ...input });
    assert.equal(snapshot.units.length, count);
    assert.equal(snapshot.omittedUnitCount, 0);
    assert.ok(snapshot.stages.length >= 3 && snapshot.stages.length <= 5);
    assert.deepEqual(snapshot.units.map((unit) => unit.artwork.id), input.search.results.map((result) => result.artwork.id));
    assert.equal(new Set(snapshot.units.map((unit) => unit.exhibition.unitId)).size, count);
    assert.ok(snapshot.units.every((unit) => !unit.stageId || snapshot.stages.some((stage) => stage.id === unit.stageId)));
  }
});

test("experience adapter binds records and versioned media, and keeps missing scene neutral", () => {
  const input = fixture(1);
  const snapshot = buildExperienceSnapshot({ query: input.search.query, ...input });
  const unit = snapshot.units[0]!;
  assert.equal(unit.artwork.metadata.title, "A Very Long English Title for a Quiet Night");
  assert.equal(unit.scene, null);
  assert.equal(unit.media.previewUrl, "/artduo-artwork/work-1?previewVersion=1&releaseVersion=release-test");
  assert.equal(unit.media.depthMapUrl, undefined);
  assert.equal(unit.caption.source, "grounded");
  assert.equal(unit.exhibition.backgroundSceneId, "unavailable-scene");
});

test("experience adapter projects only finite measured lightness and chroma for the aperture", () => {
  const input = fixture(2);
  const appearance = { meanLightness: .068, chroma: .2, brightShare: .1, darkShare: .5, colorVariation: .2 };
  input.search.results[0]!.artwork.appearance = appearance;
  input.search.results[1]!.artwork.appearance = { ...appearance, chroma: Infinity };
  const snapshot = buildExperienceSnapshot({ query: input.search.query, ...input });
  assert.deepEqual(snapshot.units[0]!.appearance, { meanLightness: .068, chroma: .2 });
  assert.equal(snapshot.units[1]!.appearance, undefined);
});

test("experience identity survives reranking and a resting intent keeps every stage gentle", () => {
  const input = fixture(5);
  const original = buildExperienceSnapshot({ query: "有点累，撑了很久", ...input });
  const reranked = buildExperienceSnapshot({ ...input, query: "有点累，撑了很久", search: {
    ...input.search, results: [...input.search.results].reverse().map((result, index) => ({ ...result, rank: index + 1 })),
  } });
  const identities = (snapshot: typeof original) => Object.fromEntries(snapshot.units.map((unit) => [unit.artwork.id, unit.exhibition.unitId]));
  assert.deepEqual(identities(reranked), identities(original));
  assert.ok(original.stages.every((stage) => stage.intensity <= 0.35 && stage.transitionIntent === "hold"));
  assert.ok(original.units.every((unit) => unit.transitionFamily === "dissolve"));
  assert.ok(original.stages.every((stage) => ["入场", "停留", "余韵"].includes(stage.label)));
});

test("request feedback preserves frozen prose and distinguishes short results from missing records", () => {
  const input = fixture(1);
  const pieces = [
    { kind: "preface" as const, text: "Original DS preface.", source: "grounded" as const },
    { kind: "note" as const, artworkId: "work-1", text: "Original DS note.", source: "grounded" as const },
    { kind: "closing" as const, text: "Original DS closing.", source: "grounded" as const },
  ];
  const snapshot = buildExperienceSnapshot({ ...input, query: "想看两幅油画", curationId: "frozen", narrativePieces: pieces });
  assert.match(snapshot.selectionNotice ?? "", /想看 2 件，本次找到 1 件/u);
  assert.equal(snapshot.preface.text, pieces[0].text);
  assert.equal(snapshot.units[0].curatorNote?.text, pieces[1].text);
  assert.equal(snapshot.closing.text, pieces[2].text);
  const complete = buildExperienceSnapshot({ ...input, query: "想看一幅油画", curationId: "frozen" });
  assert.equal(complete.selectionNotice, undefined);
  const missing = buildExperienceSnapshot({ ...fixture(2, true), query: "想看两幅油画", curationId: "frozen" });
  assert.match(missing.selectionNotice ?? "", /资料暂不可用/u);
  assert.doesNotMatch(missing.selectionNotice ?? "", /未确认同时符合/u);
  const conflict = buildExperienceSnapshot({ ...fixture(0), query: "只看莫奈，不要莫奈。", curationId: "empty" });
  assert.match(conflict.selectionNotice ?? "", /同时要求和排除了同一位作者/u);
});

test("an exclusion explains the difference between visible people and uncertain absence", () => {
  const catalog = loadWebReleaseCatalog({ releaseVersion: "2026-11-19-open-gap-739" });
  const empty = { ...fixture(0), catalog, curationId: "empty", selectionVersion: 28 };
  const view = buildExperienceSnapshot({ ...empty, query: "有没有月亮的画，不要人物？" });
  assert.equal(view.selectionNotice, "馆藏中标有「月景」的 6 幅作品里，4 幅能看到人物，另 2 幅还不能确认是否有人。");
  assert.equal(view.emptyAlternative, undefined);
  const relaxed = buildExperienceSnapshot({ ...empty, query: "想看静物，不要人物" });
  assert.equal(relaxed.selectionNotice, undefined);
});

test("a fulfilled two-stop request never inherits a missing joint-subject notice", () => {
  const input = fixture(2);
  for (const [i, result] of input.search.results.entries()) {
    const { artwork } = result;
    artwork.visualEvidence = { reviewer: "local-image-review", artworkId: artwork.id, imagePath: artwork.imageUrl,
      imageSha256: "sha256:" + "f".repeat(64), observation: i ? "巨浪向船只卷起。" : "船桅和绳索交错。",
      facts: i ? { sea: "present" } : { boats: "present" } } as WebArtwork["visualEvidence"];
  }
  const view = buildExperienceSnapshot({ ...input, curationId: "ordered", localPlanVersion: 3, query: "给我两幅，从桅杆转向海浪" });
  assert.equal(view.selectionNotice, undefined);
  assert.deepEqual(view.units.map(unit => unit.comparison?.focus?.label), ["桅杆", "海浪"]);
  assert.deepEqual(view.units.map(unit => unit.closingObservation?.text), ["船桅和绳索交错。", "巨浪向船只卷起。"]);
});

test("experience adapter counts missing records and rejects duplicate artwork references", () => {
  const missing = fixture(2, true);
  const snapshot = buildExperienceSnapshot({ query: missing.search.query, ...missing });
  assert.equal(snapshot.units.length, 1);
  assert.equal(snapshot.omittedUnitCount, 1);

  const duplicate = fixture(1);
  duplicate.search.results.push({ ...duplicate.search.results[0]!, rank: 2 });
  assert.throws(() => buildExperienceSnapshot({ query: duplicate.search.query, ...duplicate }), /Duplicate experience unit reference/);
});

test("a frozen semantic exhibition preserves its planned curve and omits unvisited empty stages", () => {
  const input = fixture(1);
  const assigned = input.narrative.growthForm.stages.find((stage) => stage.artworkIds.length)!;
  assigned.intensity = 0.62;
  assigned.transitionIntent = "fade";
  const snapshot = buildExperienceSnapshot({ ...input, query: "有点累，撑了很久", curationId: "f".repeat(64) });
  assert.equal(snapshot.stages.length, 1);
  assert.equal(snapshot.stages[0].intensity, 0.62);
  assert.equal(snapshot.stages[0].transitionIntent, "fade");
  assert.equal(snapshot.stages[0].label, assigned.label);
});

test("the actual six-work quiet plan keeps its open, similar last chapters together only in v20", () => {
  const catalog = loadWebReleaseCatalog({ rootDir: path.resolve(__dirname, "../../../.."), releaseVersion: "2026-11-19-open-gap-739" });
  const fixtures = JSON.parse(readFileSync(path.join(__dirname, "../fixtures/stage-fit-plans.json"), "utf8"));
  const query = Object.keys(fixtures).find(value => value.startsWith("最近一直在硬撑"))!;
  const plan = parseCurationIntentPlan(fixtures[query]);
  // Local vectors replay the fixed intent plan to these public artworks.
  const ids = ["artic-16648", "artic-73054", "artic-152747", "smk-KMS355", "artic-64818", "artic-111436"];
  const assignments = ids.map((artworkId, index) => ({ artworkId, stageIndex: [0, 1, 2, 2, 3, 4][index]!, vectorScore: .8, score: .9, evidence: [] }));
  const { search, growthForm } = materializeCurationSelection(catalog, query, plan, assignments, "fixture", 1);
  const input = { query, catalog, search, narrative: { ...buildCurationNarrative(search), growthForm }, route: [], curationId: "frozen" };
  const old = buildExperienceSnapshot({ ...input, selectionVersion: 19 });
  const current = buildExperienceSnapshot({ ...input, selectionVersion: 20 });
  for (const snapshot of [old, current]) {
    assert.deepEqual(snapshot.units.map(unit => unit.artwork.id), ids);
    assert.deepEqual(snapshot.units.map(unit => unit.sceneMatch?.chapter?.index), [0, 0, 1, 1, 2, 2]);
  }
  assert.equal(old.units[3]?.spatialFraming, undefined);
  assert.deepEqual(current.units.map(unit => unit.spatialFraming), ["enclosed", "open", "open", "open", "open", "not-applicable"]);
  assert.equal(old.units[4]?.sceneMatch?.version, "chapter-wall-v3");
  assert.equal(old.units[4]?.sceneMatch?.chapter?.reason, "chapter-change");
  assert.equal(current.units[4]?.sceneMatch?.version, "chapter-wall-v4");
  assert.equal(current.units[4]?.sceneMatch?.chapter?.reason, "continued-stage");
  assert.equal(current.units[4]?.scene?.id, current.units[3]?.scene?.id);
  assert.notEqual(current.units[2]?.scene?.id, current.units[1]?.scene?.id);

  const missingEvidence = { ...search, results: search.results.map(result => result.artwork.id === ids[3]
    ? { ...result, artwork: { ...result.artwork, visualEvidenceUnavailable: true } } : result) };
  const unknown = buildExperienceSnapshot({ ...input, search: missingEvidence, selectionVersion: 20 });
  assert.equal(unknown.units[3]?.spatialFraming, undefined);
  assert.equal(unknown.units[4]?.sceneMatch?.chapter?.reason, "chapter-change");
});

test("experience prose uses the actual exhibition and excludes long titles, raw prompts and collection scoring notes", () => {
  const input = fixture(2, true);
  const first = input.catalog.artworkRecordById.get("work-1")!;
  first.metadata.title = "A long title ".repeat(30);
  first.metadata.descriptionClean = `${first.metadata.title} by Anonymous. Strong melancholy fit with usable image and title signal (Prints).`;
  const query = "A private long viewing wish ".repeat(30);
  const snapshot = buildExperienceSnapshot({ ...input, query });
  assert.ok(snapshot.preface.text.includes("1 件作品"));
  assert.ok(snapshot.closing.text.includes("1 件作品"));
  assert.ok(!snapshot.preface.text.includes(query));
  assert.ok(!snapshot.preface.text.includes(first.metadata.title));
  assert.ok(snapshot.preface.text.length < 120);
  assert.ok(!snapshot.units[0]!.caption.text.includes("title signal"));
  assert.ok(snapshot.units[0]!.caption.text.includes("Oil on canvas"));
  assert.equal(snapshot.units[0]!.artwork.metadata.title, first.metadata.title);
});

test("a broad catalogue flag alone cannot drive a comparison between two paintings", () => {
  const input = fixture(1);
  const work = input.search.results[0]!.artwork;
  work.visualEvidence = {
    reviewer: "local-image-review", artworkId: work.id, imagePath: work.imageUrl,
    imageSha256: "sha256:" + "a".repeat(64), reviewedAt: "2026-12-25",
    observation: "中景湖面平静，远处低丘连绵。花朵无法确认。",
    facts: { water: "present", flowers: "present", mountain: "unknown" },
  };
  const snapshot = () => buildExperienceSnapshot({ query: input.search.query, ...input }).units[0]!;
  assert.deepEqual(snapshot().visibleSubjects, ["water"]);
  assert.deepEqual(snapshot().comparison?.details, { water: "中景湖面平静" });
  assert.ok(!JSON.stringify(snapshot().comparison).includes("花朵"));
  work.visualEvidence.imagePath = "other";
  assert.equal(snapshot().visibleSubjects, undefined);
  assert.equal(snapshot().comparison, undefined);
});
