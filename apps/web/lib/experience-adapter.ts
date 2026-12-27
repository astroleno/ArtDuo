import { confirmedObservation, partialMatchNotice } from "./visual-motifs";
import { pictureNotice, picturePosition, savedPictureRoute, type PictureRoute } from "./picture-route";
import type { ExhibitionUnit, TransitionFamily, TransitionIntent } from "@artduo/contracts";
import { VISUAL_SUBJECTS, appPath, presentConfirmedEtching } from "@artduo/contracts";
import type { ExhibitionSnapshot, ExperienceStage, ExperienceUnit, NarrativeBlock } from "@artduo/ui";
import { matchArtworkScenes, sequenceExhibition, type ExperienceSceneCandidate } from "@artduo/ui";
import { parseViewingIntent, viewingIntentConflictMessage, type ViewingIntent } from "./viewing-intent";
import { requestedArtworkCount } from "../../api/src/services/curation/intent-planner";

import type { CurationNarrative } from "./curation-narrative";
import { isGalleryArtwork } from "./artwork-eligibility";
import { artworkImageUrl } from "./artwork-image-url";
import { previewHints } from "./preview-hints";
import { publicStaticMediaUrl } from "./public-media";
import { PUBLIC_AUDIO_TRACKS } from "./public-media-manifest";
import { sceneRouteStopForIndex, type GallerySceneRouteStop } from "./gallery-route";
import type { ExperienceArtworkRecord, WebArtwork, WebReleaseCatalog, WebSearchResult } from "./release-catalog";
import { sculptureBridgeThemes } from "./sculpture-bridge-evidence";
import { emptyExhibitionAlternative } from "./empty-exhibition-alternative";
import { PRINT_DETAIL_SELECTION_VERSION } from "./semantic-curator";

const INTENT_FAMILY: Record<TransitionIntent, TransitionFamily> = {
  fade: "fade",
  drift: "lateral-pan",
  push: "depth-push",
  hold: "match-cut",
  return: "dissolve",
};
const CONTINUED_CHAPTER_SELECTION_VERSION = 20;
const subjectNames: Partial<Record<(typeof VISUAL_SUBJECTS)[number], string>> = {
  moon: "月景", sea: "海景", forest: "树林", mountain: "山景", water: "水景", waterfall: "瀑布",
  flowers: "花卉", stillLife: "静物", architecture: "建筑", interior: "室内", boats: "船只", outdoors: "户外",
};

// Only explain a blocked exclusion if the reviewed category itself has no
// confirmed counterexample. Missing or uncertain evidence cannot prove absence.
function peopleExclusionNotice(catalog: WebReleaseCatalog, intent: ViewingIntent) {
  if (intent.subjects.length !== 1 || intent.excludedSubjects.length !== 1 || intent.excludedSubjects[0] !== "people") return;
  const subject = intent.subjects[0]!;
  const name = subjectNames[subject];
  if (!name) return;
  let visible = 0, uncertain = 0;
  for (const art of catalog.artworks) {
    const review = art.visualEvidence;
    if (review?.facts[subject] !== "present" || art.visualEvidenceUnavailable || !isGalleryArtwork(art)) continue;
    if (review.facts.people === "absent") return;
    if (review.facts.people === "present") visible++;
    else uncertain++;
  }
  if (!visible && !uncertain) return;
  const group = "馆藏中标有「" + name + "」的 " + (visible + uncertain) + " 幅作品";
  if (visible && uncertain) return group + "里，" + visible + " 幅能看到人物，另 " + uncertain + " 幅还不能确认是否有人。";
  return group + (visible ? "都能看到人物。" : "都还不能确认是否有人。");
}

const comparisonSubjects: Partial<Record<(typeof VISUAL_SUBJECTS)[number], RegExp>> = {
  waterfall: /瀑布|飞瀑/u, moon: /月亮|月牙|满月|弯月|圆月|明月|月点|月光|月与/u, boats: /船|小舟|帆影/u,
  flowers: /花朵|花丛|花卉|花枝|鲜花|花束|花瓣|睡莲|荷花|菊花|玫瑰|向日葵|郁金香/u,
  mountain: /山[峦峰脉坡体]|远山|群山|雪山|高山/u, sea: /海面|海浪|海岸|海水|海湾|大海|浪花|巨浪|浪头/u,
  forest: /树林|森林|林间|松林|林地|林木/u, stillLife: /静物|器物|摆放|果盘|瓶罐/u,
  portrait: /肖像|半身|头像/u, water: /水面|水域|池水|河面|湖面|湖水|海面|河流|溪流|水道|池塘|浪花|海浪|巨浪|浪头/u,
  architecture: /建筑|教堂|屋顶|房屋|楼房|宫殿|塔楼|屋舍/u,
  interior: /室内|屋内|房间|卧室|客厅/u, people: /人物|女子|男子|妇人|男孩|女孩|人群|行人/u,
};

// Keep a bounded set of complete clauses. The client pairs neighbours after
// any route reorder. No generated notes, titles or visitor text are evidence.
function comparisonEvidence(artwork: WebArtwork, route?: PictureRoute, stageIndex?: number): Pick<ExperienceUnit, "visibleSubjects" | "comparison"> {
  const text = confirmedObservation(artwork);
  if (!text) return {};
  const readable = text.split("\n").filter(part =>
    part.length >= 3 && part.length <= 29 && !/核验|交付|预览|无法|未见|未能|证据|不等于|不作为|不计|未知|不算|裁切|按.*处理|画幅边界|图像边界|题名|签名|[<>/{}]/u.test(part));
  const clauses = readable.filter(part => part.length >= 5);
  const visibleSubjects = VISUAL_SUBJECTS.filter(key => artwork.visualEvidence?.facts[key] === "present"
    && comparisonSubjects[key]?.test(text));
  const details: NonNullable<ExperienceUnit["comparison"]>["details"] = {};
  for (const key of visibleSubjects) {
    const clause = clauses.find(part => comparisonSubjects[key]?.test(part));
    if (clause) details[key] = clause;
  }
  const firstLook = clauses.find(part => /[上下左右远近前后中]|[明暗深浅亮色光]|[横竖弯斜]|线条/u.test(part)) ?? clauses[0];
  const position = route && picturePosition(route, artwork);
  const closing = position === 2 || (position === 1 && route?.last && stageIndex === 2);
  const stop = closing ? route?.last : route?.first;
  const matches = stop && position !== undefined ? readable.filter(part => stop[1].test(part)) : [];
  const detail = matches.find(part => part.length >= 6) ?? matches[0];
  const label = route?.plan.stages[closing ? 2 : 0]?.label;
  return { visibleSubjects, ...((clauses.length || detail) && { comparison: { details, firstLook,
    ...(detail && label && { focus: { label, detail } }) } }) };
}

function stableHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function stageLabel(label: string, role: string): string {
  const known: Record<string, string> = {
    threshold: "入场",
    mirror: "映照",
    turn: "转折",
    release: "舒展",
    afterglow: "余韵",
  };
  return known[role] ?? label;
}

function inferDisplayMode(result: WebSearchResult["results"][number]): ExhibitionUnit["displayMode"] {
  const source = [
    result.artwork.title,
    result.artwork.medium,
    result.artwork.department,
    ...result.artwork.subjectTags,
    ...result.artwork.compositionTags,
  ].filter(Boolean).join(" ").toLowerCase();

  if (/\b(architecture|architectural|building|church|cathedral|interior|portal|cloister)\b/.test(source)) {
    return "static-frame";
  }
  if (/\b(video|film|animation|motion)\b/.test(source)) {
    return "motion-frame";
  }
  if (result.artwork.grade === "A" || result.artwork.gradeLabel === "director-focus") {
    return "director-focus";
  }
  return "static-frame";
}

function inferDisplayCategory(result: WebSearchResult["results"][number]): ExperienceUnit["displayCategory"] {
  if (isGalleryArtwork(result.artwork)) return "wall-painting";
  const source = [result.artwork.title, result.artwork.medium, result.artwork.department, ...result.artwork.subjectTags].filter(Boolean).join(" ").toLowerCase();
  if (/\b(architecture|architectural|building|church|cathedral|interior|portal|cloister)\b/.test(source)) return "architecture-flat";
  if (/\b(ceramic|porcelain|glass|vase|bowl|cup|jar|bronze|silver|gold|wood|ivory|sculpture|statue|figurine|terracotta|stoneware|earthenware|textile)\b/.test(source)) return "object-case";
  return "wall-painting";
}

function buildCaption(record: ExperienceArtworkRecord): NarrativeBlock {
  const { metadata } = record;
  const detail = metadata.descriptionClean?.trim() || metadata.storySnippet?.trim();
  // Release summaries sometimes contain collection/scoring notes, not public descriptions.
  if (detail && !/\bStrong\s+.+\s+fit with usable image and title signal\b/i.test(detail)) {
    const characters = Array.from(detail);
    return { text: characters.length > 180 ? `${characters.slice(0, 180).join("")}…` : detail, source: "grounded" };
  }
  const facts = [metadata.yearLabel && `年代：${metadata.yearLabel}`, metadata.medium && `媒材：${metadata.medium}`].filter(Boolean);
  return facts.length > 0
    ? { text: `${facts.join("；")}。可以从材料与画面细节开始观看。`, source: "grounded" }
    : { text: "先从这件作品的画面与材质开始观看。", source: "fallback" };
}

function buildRationale(tokens: string[], sceneLabel?: string): NarrativeBlock {
  const evidence = tokens.filter(Boolean).slice(0, 4);
  if (evidence.length > 0) {
    return { text: `检索线索：${evidence.join("、")}${sceneLabel ? `；所在展厅：${sceneLabel}` : ""}。`, source: "grounded" };
  }
  return { text: sceneLabel ? `这件作品安排在「${sceneLabel}」，可从画面本身开始停留。` : "可从作品本身开始停留，再决定观看的方向。", source: "fallback" };
}

function stageForArtwork(
  artworkId: string,
  stages: ExperienceStage[],
  artworkIdsByStage: Map<string, string[]>,
): string | null {
  return stages.find((stage) => artworkIdsByStage.get(stage.id)?.includes(artworkId))?.id ?? null;
}

export function buildExperienceSnapshot(input: {
  query: string;
  catalog: WebReleaseCatalog;
  search: WebSearchResult;
  narrative: CurationNarrative;
  route: GallerySceneRouteStop[];
  curationId?: string;
  unrecordedPlatePolicy?: true;
  selectionVersion?: number;
  localPlanVersion?: number;
  narrativePieces?: Array<{ kind: "preface" | "note" | "closing"; artworkId?: string; text: string; source: "grounded" | "fallback" }>;
  closingObservations?: Array<{ artworkId: string; text: string }>;
  narrativeComplete?: boolean;
}): ExhibitionSnapshot {
  const { catalog, search, narrative, query } = input;
  const picture = savedPictureRoute(query, input.localPlanVersion);
  const presentText = input.unrecordedPlatePolicy ? presentConfirmedEtching : undefined;
  const continueChapters = Boolean(input.curationId) && (input.selectionVersion ?? 0) >= CONTINUED_CHAPTER_SELECTION_VERSION;
  // Tone is read from each room photograph: overall light, colour temperature and window view.
  const roomProfiles: Array<Pick<ExperienceSceneCandidate, "paletteFamilies" | "lightDirection" | "tone"> & { id: string }> = [
    { id: "bg-004", paletteFamilies: ["warm", "earth", "muted"], lightDirection: "left", tone: { brightness: .62, warmth: .75, view: "garden" } },
    { id: "bg-012", paletteFamilies: ["neutral", "cool", "monochrome"], lightDirection: "top", tone: { brightness: .82, warmth: .45, view: "none" } },
    { id: "bg-015", paletteFamilies: ["neutral", "luminous", "muted"], lightDirection: "top", tone: { brightness: .92, warmth: .4, view: "none" } },
    { id: "bg-022", paletteFamilies: ["warm", "earth", "luminous"], lightDirection: "right", tone: { brightness: .78, warmth: .65, view: "city" } },
    { id: "bg-027", paletteFamilies: ["cool", "neutral", "muted", "monochrome", "dark"], lightDirection: "top", tone: { brightness: .3, warmth: .3, view: "none" } },
    { id: "bg-034", paletteFamilies: ["balanced", "contrast", "luminous", "neutral"], lightDirection: "top", tone: { brightness: .78, warmth: .55, view: "garden" } },
  ];
  const sceneCandidates: ExperienceSceneCandidate[] = roomProfiles.flatMap(({ id, ...profile }) => {
    const scene = catalog.backgroundSceneRecordById.get(id);
    if (!scene) return [];
    // The original chamber's lower wall ends above its foreground bench.
    const prepared = id === "bg-015" ? { ...scene, stage_profile: { ...scene.stage_profile,
      primary_mount_zone: { shape: "rect" as const, rect: { x: .16, y: .23, width: .68, height: .47 } } } } : scene;
    const resource = (suffix: string) => publicStaticMediaUrl(`/artduo-gallery/lighting/v2/${id}-${suffix}`, catalog.releaseVersion);
    return [{ scene: prepared, imageUrl: resource("1600.webp"), imageUrlSmall: resource("960.webp"),
      lightMaps: { depthUrl: resource("depth.png"), normalUrl: resource("normal.png") }, ...profile }];
  });
  const quietJourney = !input.curationId && parseViewingIntent(query).rest;
  const stages: ExperienceStage[] = narrative.growthForm.stages.map((stage) => ({
    id: stage.id,
    role: stage.role,
    label: input.curationId ? (presentText?.(stage.label) ?? stage.label) : quietJourney ? (stage.role === "threshold" ? "入场" : stage.role === "afterglow" ? "余韵" : "停留") : stageLabel(stage.label, stage.role),
    valence: stage.valence,
    arousal: stage.arousal,
    tension: stage.tension,
    wonder: stage.wonder,
    intimacy: stage.intimacy,
    intensity: quietJourney ? Math.min(stage.intensity, 0.35) : stage.intensity,
    transitionIntent: quietJourney ? "hold" : stage.transitionIntent,
  }));
  const artworkIdsByStage = new Map(narrative.growthForm.stages.map((stage) => [stage.id, stage.artworkIds]));
  const endingByArtwork = new Map(input.closingObservations?.map(observation => [observation.artworkId, observation.text]));
  const unitIds = new Set<string>();
  const artworkIds = new Set<string>();
  let omittedUnitCount = 0;
  const hints = previewHints(catalog, search.results.flatMap(({ artwork }) => {
    const key = catalog.artworkRecordById.get(artwork.id)?.media.sourceAssetFingerprint;
    return key ? [key] : [];
  }));

  const units: ExperienceUnit[] = search.results.flatMap((result, index) => {
    const record = catalog.artworkRecordById.get(result.artwork.id);
    if (!record) {
      omittedUnitCount += 1;
      return [];
    }

    const unitId = `unit-${record.id}`;
    if (unitIds.has(unitId) || artworkIds.has(record.id)) {
      throw new TypeError(`Duplicate experience unit reference: ${unitId}`);
    }
    unitIds.add(unitId);
    artworkIds.add(record.id);

    const stop = sceneRouteStopForIndex(input.route, index);
    const scene = (stop && catalog.backgroundSceneRecordById.get(stop.scene.id))
      ?? (result.scene && catalog.backgroundSceneRecordById.get(result.scene.id))
      ?? null;
    const sceneId = scene?.id ?? stop?.scene.id ?? result.scene?.id ?? "unavailable-scene";
    const last = index === search.results.length - 1;
    const exhibition: ExhibitionUnit = {
      unitId,
      artworkId: record.id,
      backgroundSceneId: sceneId,
      order: index,
      role: index === 0 ? "opening" : last ? "closing" : index % 3 === 0 ? "bridge" : "focus",
      displayMode: inferDisplayMode(result),
      transitionIn: {
        family: quietJourney ? "dissolve" : INTENT_FAMILY[stop?.transitionIntent ?? "fade"],
        durationMs: 1400,
        intensity: "moderate",
        implementationHint: "auto",
      },
    };
    const media = record.media;
    const caption = buildCaption(record);
    const rationale = buildRationale(result.matchedTokens, scene?.asset.label_cn ?? stop?.scene.label);
    const stageId = stageForArtwork(record.id, stages, artworkIdsByStage);
    const observed = comparisonEvidence(result.artwork, picture, stages.findIndex(stage => stage.id === stageId));
    const detail = observed.comparison?.focus?.detail;
    const closingObservation = detail ? detail + "。" : endingByArtwork.get(record.id);
    const displayCategory = inferDisplayCategory(result);
    const bridgeThemes = displayCategory === "wall-painting" ? sculptureBridgeThemes(result.artwork) : [];
    // A tiny incidental flower and a field of flowers can share a broad
    // catalogue flag. A comparison needs the subject in the visible account too.
    const measuredAppearance = result.artwork.appearance;
    const appearance = measuredAppearance && [measuredAppearance.meanLightness, measuredAppearance.chroma]
      .every(value => Number.isFinite(value) && value >= 0 && value <= 1)
      ? { meanLightness: measuredAppearance.meanLightness, chroma: measuredAppearance.chroma } : undefined;

    return [{
      exhibition,
      artwork: record,
      displayCredits: record.displayCredits,
      ...(appearance ? { appearance } : {}),
      ...observed,
      scene,
      stageId,
      caption,
      rationale,
      curatorNote: input.narrativePieces?.find((piece) => piece.kind === "note" && piece.artworkId === record.id),
      ...(closingObservation ? { closingObservation: { text: closingObservation, source: "fallback" as const } } : {}),
      media: {
        previewHint: media.sourceAssetFingerprint ? hints.get(media.sourceAssetFingerprint) : undefined,
        previewUrl: artworkImageUrl(record.id, "preview", catalog.releaseVersion),
        fullUrl: artworkImageUrl(record.id, "full", catalog.releaseVersion),
        backgroundUrl: scene ? stop?.scene.imageUrl ?? result.scene?.imageUrl : undefined,
        depthMapUrl: media.depthMap?.version === catalog.releaseVersion
          && media.depthMap.sourceAssetFingerprint === media.sourceAssetFingerprint
          ? artworkImageUrl(record.id, "depth", catalog.releaseVersion)
          : undefined,
      },
      transitionFamily: quietJourney ? "dissolve" : INTENT_FAMILY[stop?.transitionIntent ?? "fade"],
      displayCategory,
      ...(bridgeThemes.length ? { sculptureBridgeThemes: bridgeThemes } : {}),
      retrievalEvidence: { score: result.combinedScore, matchedTokens: result.matchedTokens },
      ...(continueChapters && !result.artwork.visualEvidenceUnavailable
        ? { spatialFraming: result.artwork.visualEvidence?.spatialFraming } : {}),
    }];
  });

  for (const unit of units) {
    if (unit.exhibition.artworkId !== unit.artwork.id || unit.stageId && !stages.some((stage) => stage.id === unit.stageId)) {
      throw new TypeError(`Experience snapshot reference mismatch: ${unit.exhibition.unitId}`);
    }
  }

  const recipeVersion = input.curationId ? "experience-v2" : "experience-v1";
  const snapshotKey = `${catalog.releaseVersion}\n${recipeVersion}\n${input.curationId ?? query.trim()}`;
  const grounded = units.length > 0;
  const preface: NarrativeBlock = grounded
    ? { text: `${units.length} 件作品，点击画作可放大。`, source: "grounded" }
    : { text: "这次展览暂时没有可展示的作品。可以换一种说法，再重新策展。", source: "fallback" };
  const closing: NarrativeBlock = grounded
    ? { text: `${units.length} 件作品，看到这里。`, source: "grounded" }
    : { text: "这次没有可回看的作品。调整观看方向后，可以从新的展览重新开始。", source: "fallback" };
  const requestedCount = requestedArtworkCount(query);
  const shown = search.results.filter(result => artworkIds.has(result.artwork.id)).map(result => result.artwork);
  const emptyIntent = !units.length && !omittedUnitCount && !picture
    ? parseViewingIntent(query, catalog.artworks.flatMap(artwork => artwork.artistDisplayName ? [artwork.artistDisplayName] : []))
    : undefined;
  const conflict = emptyIntent && viewingIntentConflictMessage(emptyIntent);
  const selectionNotice = picture && !omittedUnitCount ? pictureNotice(picture, shown, requestedCount) : !units.length
    ? conflict ?? (emptyIntent && peopleExclusionNotice(catalog, emptyIntent))
    : input.curationId && requestedCount && units.length < requestedCount
      ? `你想看 ${requestedCount} 件，本次找到 ${units.length} 件；${omittedUnitCount ? "部分作品资料暂不可用。" : "其余作品暂未确认同时符合条件。"}`
      : input.curationId ? partialMatchNotice(query, shown) : undefined;

  return {
    schemaVersion: 1,
    recipeVersion,
    curationId: input.curationId,
    narrativeComplete: input.narrativeComplete,
    releaseVersion: catalog.releaseVersion,
    exhibitionId: `ex-${stableHash(snapshotKey)}`,
    query,
    ...(presentText ? { presentationQuery: presentText(query) } : {}),
    title: narrative.title,
    preface: input.narrativePieces?.find((piece) => piece.kind === "preface") ?? preface,
    closing: input.narrativePieces?.find((piece) => piece.kind === "closing") ?? closing,
    stages: input.curationId ? stages.filter((stage) => units.some((unit) => unit.stageId === stage.id)) : stages,
    units: matchArtworkScenes(input.curationId ? units : sequenceExhibition(units), sceneCandidates, input.curationId ? stages : [],
      continueChapters ? "chapter-wall-v4" : "chapter-wall-v3"),
    sceneCandidates,
    audioTracks: PUBLIC_AUDIO_TRACKS.map(track => publicStaticMediaUrl(`/ambient-audio/${encodeURIComponent(track)}`, catalog.releaseVersion)),
    omittedUnitCount,
    selectionNotice,
    emptyAlternative: emptyIntent && !conflict && input.curationId && (input.selectionVersion ?? 0) >= PRINT_DETAIL_SELECTION_VERSION
      ? emptyExhibitionAlternative(catalog, query) : undefined,
  };
}
