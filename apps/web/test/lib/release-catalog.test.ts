import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { embedText } from "@artduo/corpus";

import { loadArtworkMedia, loadWebReleaseCatalog, searchBackgroundScenes, searchReleaseCatalog } from "../../lib/release-catalog";

test("image requests copy only one work and follow the same revised media and catalog identity", () => {
  const rootDir = buildReleaseFixture();
  try {
    const image = () => loadArtworkMedia("met-moon", { rootDir });
    const cold = image();
    const warm = image();
    assert.equal(cold.artwork?.id, "met-moon");
    assert.equal(cold.artworkRecord?.id, "met-moon");
    assert.deepEqual(warm, cold);
    assert.ok(!("embeddingRecords" in warm));
    warm.artwork!.title = "changed in a caller";
    cold.artworkRecord!.media.imageUrlPreview = "changed.jpg";
    assert.notEqual(image().artwork!.title, warm.artwork!.title);
    assert.notEqual(image().artworkRecord!.media.imageUrlPreview, "changed.jpg");
    const file = path.join(warm.releaseDir, "media-01.json");
    const rows = JSON.parse(readFileSync(file, "utf8"));
    rows[0].media.imageUrlPreview = "images/corrected.jpg";
    writeJson(file, rows);
    assert.equal(image().artworkRecord!.media.imageUrlPreview, "images/corrected.jpg");
    assert.equal(loadArtworkMedia("missing", { rootDir }).artwork, undefined);
  } finally { rmSync(rootDir, { recursive: true, force: true }); }
});

test("catalog reuse isolates callers and invalidates changed shards, new ledgers and replaced reviewed images", () => {
  const rootDir = buildReleaseFixture();
  const version = "2026-04-25-curation-b", releaseDir = path.join(rootDir, "data/releases", version);
  try {
    const first = loadWebReleaseCatalog({ rootDir });
    first.artworkById.get("met-moon")!.title = "Caller mutation";
    assert.notEqual(loadWebReleaseCatalog({ rootDir }).artworkById.get("met-moon")!.title, "Caller mutation");
    const metadataFile = path.join(releaseDir, "metadata-01.json");
    const metadata = JSON.parse(readFileSync(metadataFile, "utf8"));
    metadata[0].metadata.title = "Corrected title"; writeJson(metadataFile, metadata);
    assert.equal(loadWebReleaseCatalog({ rootDir }).artworkById.get("met-moon")!.title, "Corrected title");
    const imagePath = "images/moon.jpg", image = Buffer.from("verified delivered pixels");
    mkdirSync(path.join(releaseDir, "images")); writeFileSync(path.join(releaseDir, imagePath), image);
    const mediaFile = path.join(releaseDir, "media-01.json"), media = JSON.parse(readFileSync(mediaFile, "utf8"));
    media[0].media.imageUrlPreview = imagePath; writeJson(mediaFile, media);
    const unreviewed = loadWebReleaseCatalog({ rootDir });
    assert.equal(unreviewed.artworkById.get("met-moon")!.visualEvidence, undefined);
    writeJson(path.join(releaseDir, "visual-reviews.json"), { schemaVersion: 1, releaseVersion: version, reviews: [{ artworkId: "met-moon", imagePath,
      imageSha256: `sha256:${createHash("sha256").update(image).digest("hex")}`, reviewer: "local-image-review", reviewedAt: "2026-10-23", facts: { water: "present", boats: "absent" }, observation: "Recorded image observation." }] });
    const reviewed = loadWebReleaseCatalog({ rootDir });
    assert.ok(reviewed.artworkById.get("met-moon")!.visualEvidence);
    writeFileSync(path.join(releaseDir, imagePath), "changed delivered pixels");
    const changed = loadWebReleaseCatalog({ rootDir });
    assert.equal(changed.artworkById.get("met-moon")!.visualEvidence, undefined);
    assert.equal(changed.artworkById.get("met-moon")!.visualEvidenceUnavailable, true);
    assert.notEqual(changed.visualEvidenceVersion, reviewed.visualEvidenceVersion);
  } finally { rmSync(rootDir, { recursive: true, force: true }); }
});

test("gallery search excludes objects before vector candidate limits and never fills a short route with them", () => {
  const rootDir = buildReleaseFixture();
  try {
    const catalog = loadWebReleaseCatalog({ rootDir });
    const object = catalog.artworkById.get("met-joy")!;
    object.medium = "Bronze";
    object.subjectTags = ["Sculpture"];
    const search = searchReleaseCatalog(catalog, "bright joy music spring", { limit: 12, vectorCandidateCount: 1 });
    assert.deepEqual(search.results.map((result) => result.artwork.id), ["met-moon"]);
    assert.equal(search.results[0]!.rank, 1);
    const other = catalog.artworkById.get("met-moon")!;
    other.medium = "Limestone";
    other.subjectTags = ["Sculpture-Architectural"];
    assert.deepEqual(searchReleaseCatalog(catalog, "quiet moon").results, []);
  } finally {
    rmSync(rootDir, { recursive: true, force: true });
  }
});

function writeJson(filePath: string, value: unknown): void {
  writeFileSync(filePath, JSON.stringify(value, null, 2));
}

function buildReleaseFixture(): string {
  const rootDir = mkdtempSync(path.join(os.tmpdir(), "artduo-web-release-"));
  const releaseVersion = "2026-04-25-curation-b";
  const releaseDir = path.join(rootDir, "data", "releases", releaseVersion);
  mkdirSync(releaseDir, { recursive: true });

  const moonVector = embedText("quiet moon contemplation figures night landscape").vector;
  const joyVector = embedText("bright joy garden dance music spring").vector;

  writeJson(path.join(releaseDir, "manifest.json"), {
    release: {
      corpusVersion: releaseVersion,
      backgroundCatalogVersion: releaseVersion,
      contractsVersion: "0.1.0",
      createdAt: "2026-04-25T10:00:00.000Z",
    },
    shards: {
      metadata: [{ id: "metadata-01", url: "./metadata-01.json", checksum: "sha256:test", sizeBytes: 1, recordCount: 2 }],
      search: [{ id: "search-01", url: "./search-01.json", checksum: "sha256:test", sizeBytes: 1, recordCount: 2 }],
      mediaIndex: [{ id: "media-01", url: "./media-01.json", checksum: "sha256:test", sizeBytes: 1, recordCount: 2 }],
      backgroundScenes: [{ id: "background-scenes-01", url: "./background-scenes-01.json", checksum: "sha256:test", sizeBytes: 1, recordCount: 1 }],
      embeddings: [{ id: "embeddings-01", url: "./embeddings-01.json", checksum: "sha256:test", sizeBytes: 1, recordCount: 2 }],
    },
  });

  writeJson(path.join(releaseDir, "metadata-01.json"), [
    {
      id: "met-moon",
      source: "met",
      sourceArtworkId: "1",
      version: releaseVersion,
      metadata: {
        title: "Two Men Contemplating the Moon",
        artistDisplayName: "Caspar David Friedrich",
        yearLabel: "ca. 1825-30",
        medium: "Oil on canvas",
        department: "European Paintings",
        objectUrl: "https://example.test/moon",
        descriptionClean: "A quiet nocturne made for contemplation.",
        storySnippet: "Two figures pause under a moonlit sky.",
        moodTags: ["contemplation"],
        colorTags: ["cool-dark"],
        subjectTags: ["moon", "figures"],
        compositionTags: ["landscape"],
      },
      presentation: {
        grade: "A",
        gradeLabel: "director-focus",
        motionProfile: "static",
        narrationMode: "caption",
        sceneAffinity: {
          sceneTypes: ["gallery_interior"],
          paletteModes: ["cool-dark"],
          transitionTags: ["fade"],
        },
      },
    },
    {
      id: "met-joy",
      source: "met",
      sourceArtworkId: "2",
      version: releaseVersion,
      metadata: {
        title: "Spring Dance",
        artistDisplayName: "Unknown Artist",
        yearLabel: "1901",
        medium: "Oil on panel",
        descriptionClean: "A bright scene of garden music.",
        storySnippet: "A garden gathering turns toward joy.",
        moodTags: ["joy"],
        colorTags: ["bright"],
        subjectTags: ["garden", "dance"],
        compositionTags: ["group"],
      },
      presentation: {
        grade: "B",
        gradeLabel: "emotional-pillar",
        motionProfile: "static",
        narrationMode: "caption",
        sceneAffinity: {
          sceneTypes: ["gallery_interior"],
          paletteModes: ["warm"],
          transitionTags: ["light-swell"],
        },
      },
    },
  ]);

  writeJson(path.join(releaseDir, "search-01.json"), [
    {
      id: "met-moon",
      source: "met",
      sourceArtworkId: "1",
      version: releaseVersion,
      retrieval: {
        searchText: "quiet moon contemplation figures night landscape",
        searchTextShort: "quiet moon contemplation",
        emotionLabels: ["contemplation"],
        energyLevel: "low",
        valence: "mixed",
        pace: "still",
        spaceSense: "open",
        keywordBoosts: ["moon", "night"],
      },
    },
    {
      id: "met-joy",
      source: "met",
      sourceArtworkId: "2",
      version: releaseVersion,
      retrieval: {
        searchText: "bright joy garden dance music spring",
        searchTextShort: "bright garden dance",
        emotionLabels: ["joy"],
        energyLevel: "high",
        valence: "bright",
        pace: "active",
        spaceSense: "open",
        keywordBoosts: ["garden", "music"],
      },
    },
  ]);

  writeJson(path.join(releaseDir, "media-01.json"), [
    {
      id: "met-moon",
      source: "met",
      sourceArtworkId: "1",
      version: releaseVersion,
      media: {
        baseImageUrl: "https://images.example.test/moon.jpg",
        imageUrlPreview: "https://images.example.test/moon-preview.jpg",
        imageUrlFull: "https://images.example.test/moon-full.jpg",
        aspectRatioHint: "landscape",
        visualPresentation: {
          contentBounds: { x: 0.08, y: 0.12, width: 0.84, height: 0.74 },
          contentAspectRatio: 1.45,
          whiteBorderRatio: 0.24,
          cropStrategy: "trim-border",
          confidence: 0.82,
          source: "fixture-vlm",
          notes: ["large paper margin around painted scene"],
        },
        hasMotionAsset: false,
        mediaVersion: "2026-04-25T00:00:00.000Z",
      },
    },
    {
      id: "met-joy",
      source: "met",
      sourceArtworkId: "2",
      version: releaseVersion,
      media: {
        baseImageUrl: "https://images.example.test/joy.jpg",
        imageUrlPreview: "https://images.example.test/joy-preview.jpg",
        aspectRatioHint: "square",
        hasMotionAsset: false,
        mediaVersion: "2026-04-25T00:00:00.000Z",
      },
    },
  ]);

  writeJson(path.join(releaseDir, "background-scenes-01.json"), [
    {
      id: "bg-moon",
      asset: {
        original_filename: "bg-moon.png",
        local_public_path: "/artduo-gallery/bg-moon.png",
        label_cn: "月光静室",
      },
      image_info: { width: 1600, height: 900, aspect_ratio: "16:9", orientation: "landscape" },
      visual_profile: {
        scene_type: "gallery_interior",
        styles: ["classical"],
        materials: ["stone"],
        lighting: ["moonlight"],
        mood: ["serene", "quiet"],
        palette: ["cool-dark"],
        composition: ["centered"],
      },
      curation_profile: {
        emotion_ids: ["contemplation"],
        artwork_palette_modes: ["cool-dark"],
      },
      ui_profile: {
        overlay_readability: "high",
        safe_text_zones: ["left", "center"],
        mobile_crop_tolerance: "good",
        visual_busyness: 0.2,
      },
      stage_profile: {
        primary_mount_zone: { shape: "rect", rect: { x: 0.32, y: 0.2, width: 0.4, height: 0.55 } },
        preferred_artwork_scale: "medium",
        depth_strategy: "layered-room",
      },
      transition_profile: {
        entry_families: ["fade", "dissolve"],
        exit_families: ["dissolve", "depth-push"],
        transition_tempo: "slow",
        transition_intensity: "soft",
        implementation_hint: "css",
      },
      retrieval_profile: {
        search_text: "quiet moon contemplation cool dark gallery",
        search_terms: ["quiet", "moon", "contemplation", "cool-dark", "gallery-interior"],
        embedding_text: "月光静室; scene_type=gallery_interior; mood=serene, quiet; palette=cool dark; materials=stone, shadow, moonlight",
      },
    },
  ]);

  writeJson(path.join(releaseDir, "embeddings-01.json"), [
    {
      id: "met-moon",
      source: "met",
      sourceArtworkId: "1",
      version: releaseVersion,
      theme: "contemplation",
      model: "local-hash-embedding-v1",
      dimensions: moonVector.length,
      title: "Two Men Contemplating the Moon",
      artistDisplayName: "Caspar David Friedrich",
      grade: "A",
      moodTags: ["contemplation"],
      text: "quiet moon contemplation figures night landscape",
      tokenCount: 6,
      vector: moonVector,
    },
    {
      id: "met-joy",
      source: "met",
      sourceArtworkId: "2",
      version: releaseVersion,
      theme: "joy",
      model: "local-hash-embedding-v1",
      dimensions: joyVector.length,
      title: "Spring Dance",
      artistDisplayName: "Unknown Artist",
      grade: "B",
      moodTags: ["joy"],
      text: "bright joy garden dance music spring",
      tokenCount: 6,
      vector: joyVector,
    },
  ]);

  return rootDir;
}

test("loads the release manifest into gallery-ready artwork records", () => {
  const rootDir = buildReleaseFixture();
  const catalog = loadWebReleaseCatalog({ rootDir });

  assert.equal(catalog.releaseVersion, "2026-04-25-curation-b");
  assert.equal(catalog.artworkCount, 2);
  assert.equal(catalog.backgroundSceneCount, 1);
  assert.equal(catalog.backgroundSceneEmbeddingRecords.length, 1);
  assert.equal(catalog.artworks[0]?.id, "met-moon");
  assert.equal(catalog.artworks[0]?.title, "Two Men Contemplating the Moon");
  assert.equal(catalog.artworks[0]?.imageUrl, "https://images.example.test/moon-preview.jpg");
  assert.equal(catalog.artworks[0]?.visualPresentation?.cropStrategy, "trim-border");
  assert.deepEqual(catalog.artworks[0]?.visualPresentation?.contentBounds, { x: 0.08, y: 0.12, width: 0.84, height: 0.74 });
  assert.equal(catalog.artworks[0]?.detailHref, "/artwork/met-moon?releaseVersion=2026-04-25-curation-b");
  assert.equal(catalog.backgroundSceneRecordById.get("bg-moon")?.stage_profile.primary_mount_zone.rect?.x, 0.32);
  assert.equal(catalog.artworkRecordById.get("met-moon")?.metadata.title, "Two Men Contemplating the Moon");
  assert.match(catalog.backgroundScenes[0]?.embeddingText ?? "", /moonlight/);
});

test("searches a visitor sentence into ranked gallery cards with detail links", () => {
  const rootDir = buildReleaseFixture();
  const catalog = loadWebReleaseCatalog({ rootDir });
  const result = searchReleaseCatalog(catalog, "I want a quiet moonlit landscape", { limit: 2 });

  assert.equal(result.query, "I want a quiet moonlit landscape");
  assert.equal(result.normalizedQuery, "i want a quiet moonlit landscape");
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0]?.artwork.id, "met-moon");
  assert.equal(result.results[0]?.artwork.detailHref, "/artwork/met-moon?query=I+want+a+quiet+moonlit+landscape&releaseVersion=2026-04-25-curation-b");
  assert.equal(searchReleaseCatalog(catalog, "I want a quiet moonlit room").results.length, 0);
  assert.deepEqual(result.results[0]?.artwork.moodTags, ["contemplation"]);
  assert.equal(result.results[0]?.scene?.imageUrl, "/artduo-gallery/bg-moon.png");
  assert.ok(result.results[0]?.matchedTokens.includes("subject:moon"));
});

test("hard subject constraints run before vector truncation and do not pad unmatched results", () => {
  const rootDir = buildReleaseFixture();
  try {
    const catalog = loadWebReleaseCatalog({ rootDir });
    assert.equal(searchReleaseCatalog(catalog, "想看月光", { limit: 12, vectorCandidateCount: 1 }).results[0]?.artwork.id, "met-moon");
    assert.deepEqual(searchReleaseCatalog(catalog, "想看海", { limit: 12 }).results, []);
    assert.deepEqual(searchReleaseCatalog(catalog, "不要太明亮").results.map((entry) => entry.artwork.id), ["met-moon"]);
  } finally { rmSync(rootDir, { recursive: true, force: true }); }
});

test("searches background scenes directly from the visitor query", () => {
  const rootDir = buildReleaseFixture();
  const catalog = loadWebReleaseCatalog({ rootDir });
  const result = searchBackgroundScenes(catalog, "quiet moonlit stone room", { limit: 1 });

  assert.equal(result.query, "quiet moonlit stone room");
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0]?.scene.id, "bg-moon");
  assert.ok((result.results[0]?.combinedScore ?? 0) > 0);
});

test("returns an empty gallery result for queries without searchable tokens", () => {
  const rootDir = buildReleaseFixture();
  const catalog = loadWebReleaseCatalog({ rootDir });
  const result = searchReleaseCatalog(catalog, "!!!", { limit: 2 });

  assert.equal(result.normalizedQuery, "");
  assert.equal(result.results.length, 0);
});

test("reports the shard kind and id when a release shard is missing", () => {
  const rootDir = buildReleaseFixture();
  rmSync(path.join(rootDir, "data", "releases", "2026-04-25-curation-b", "media-01.json"));

  assert.throws(
    () => loadWebReleaseCatalog({ rootDir }),
    /Failed to load mediaIndex shard media-01/,
  );
});
