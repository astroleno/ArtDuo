"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { appPath } from "@artduo/contracts";

import { ExperienceShell, replaceExperienceHistory, clearArtworkDeparture, rememberArtworkDeparture } from "@artduo/ui";
import type { ExperiencePosition, ExhibitionSnapshot, SculptureRoomScene, SculptureWork } from "@artduo/ui";

import { buildExperienceEntryHref, experienceHrefForPosition, restoreExperienceRoute } from "../lib/experience-navigation";
import { beginExperienceTimingIfMissing, recordExperienceDegradation, recordExperienceMilestone, sendAnonymousExperienceDuration, takeRealExperienceSubmissionMs } from "../lib/experience-analytics";
import { useCurationNarrative } from "./use-curation-narrative";
import { useHandwrittenKeepsake } from "./use-handwritten-keepsake";
import { requestSculptureNarrative } from "../lib/sculpture-narrative-client";

function detailDestination(artworkId: string, position: ExperiencePosition, active: ExhibitionSnapshot) {
  const unit = active.units.find((candidate) => candidate.artwork.id === artworkId);
  if (!unit) return;
  const returnTo = experienceHrefForPosition(active, position);
  const params = new URLSearchParams({
    releaseVersion: active.releaseVersion,
    returnTo,
    query: active.query,
    backgroundSceneId: unit.scene?.id ?? "",
    retrievalScore: String(unit.retrievalEvidence.score),
    matchedTokens: unit.retrievalEvidence.matchedTokens.join(","),
  });
  return { returnTo, href: `/artwork/${encodeURIComponent(artworkId)}?${params.toString()}` };
}

export function ExperienceRouteClient({ snapshot, initialPosition, sculptures, canonicalHref, observeExperience = false, curationSource }: { snapshot: ExhibitionSnapshot; initialPosition: ExperiencePosition; sculptures: { works: SculptureWork[]; scenes: SculptureRoomScene[] }; canonicalHref?: string; observeExperience?: boolean; curationSource?: "fresh" | "lookup" | "restore" }) {
  const router = useRouter();
  const handwritingProvider = useHandwrittenKeepsake();
  const [restoredRoute] = useState(() => restoreExperienceRoute(snapshot, initialPosition, typeof window === "undefined" ? undefined : window.location.href));
  const [routePosition, setRoutePosition] = useState(restoredRoute.position);
  const [routeSnapshot, setRouteSnapshot] = useState(restoredRoute.snapshot);
  const [detailNavigation, setDetailNavigation] = useState<{ returnTo: string; slow: boolean } | null>(null);
  useEffect(() => {
    // The first response already contains the saved selection. Publish its
    // identity without fetching and rebuilding the same exhibition a second time.
    // A cached first response may mount again on Forward. Its address already
    // contains a newer work/phase; don't replace it with the original preface.
    if (canonicalHref && !restoredRoute.restored) replaceExperienceHistory(appPath(canonicalHref));
  }, [canonicalHref, restoredRoute]);
  useEffect(() => {
    if (!detailNavigation) return;
    const timer = setTimeout(() => setDetailNavigation(current => current ? { ...current, slow: true } : null), 8000);
    return () => clearTimeout(timer);
  }, [detailNavigation?.returnTo]);
  const cancelDetail = useCallback(() => {
    if (!detailNavigation) return;
    clearArtworkDeparture();
    const returnTo = detailNavigation.returnTo;
    setDetailNavigation(null);
    // A newer navigation supersedes the pending RSC response. Clearing UI state
    // alone would let a late response unexpectedly take the visitor away.
    router.replace(returnTo, { scroll: false });
  }, [router, detailNavigation]);
  const { pieces, pending } = useCurationNarrative({ curationId: snapshot.curationId, releaseVersion: snapshot.releaseVersion,
    artworkIds: snapshot.units.map((unit) => unit.artwork.id), complete: snapshot.narrativeComplete });
  const narratedSnapshot = useMemo(() => ({ ...routeSnapshot,
    narrativePending: pending,
    preface: pieces.find((piece) => piece.kind === "preface") ?? routeSnapshot.preface,
    closing: pieces.find((piece) => piece.kind === "closing") ?? routeSnapshot.closing,
    units: routeSnapshot.units.map((unit) => ({ ...unit, curatorNote: pieces.find((piece) => piece.kind === "note" && piece.artworkId === unit.artwork.id) ?? unit.curatorNote })),
  }), [routeSnapshot, pieces, pending]);
  useEffect(() => {
    const restoreFromUrl = () => {
      const restored = restoreExperienceRoute(snapshot, initialPosition, window.location.href);
      if (!restored.restored) return;
      setDetailNavigation(null);
      setRouteSnapshot(restored.snapshot);
      setRoutePosition(restored.position);
    };
    window.addEventListener("popstate", restoreFromUrl);
    return () => window.removeEventListener("popstate", restoreFromUrl);
  }, [snapshot, initialPosition]);
  const onPositionChange = useCallback((position: ExperiencePosition, active: ExhibitionSnapshot) => {
    const href = appPath(experienceHrefForPosition(active, position));
    if (`${window.location.pathname}${window.location.search}` !== href) {
      replaceExperienceHistory(href);
    }
  }, [snapshot]);
  const onDetail = useCallback((artworkId: string, position: ExperiencePosition, active: ExhibitionSnapshot) => {
    if (detailNavigation) return;
    const destination = detailDestination(artworkId, position, active);
    if (!destination) return;
    rememberArtworkDeparture(artworkId, "detail", document.querySelector<HTMLImageElement>("dialog[open] .experience-reading-artwork img"));
    setDetailNavigation({ returnTo: destination.returnTo, slow: false });
    router.push(destination.href);
  }, [router, detailNavigation]);
  const prepareDetail = useCallback((artworkId: string, position: ExperiencePosition, active: ExhibitionSnapshot) => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (!navigator.onLine || connection?.saveData || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "")) return;
    const destination = detailDestination(artworkId, position, active);
    if (destination) router.prefetch(destination.href);
  }, [router]);
  const restartHref = buildExperienceEntryHref(snapshot.query);
  const onRestart = useCallback(() => {
    router.push(restartHref);
  }, [router, restartHref]);
  useEffect(() => {
    beginExperienceTimingIfMissing();
    recordExperienceMilestone("snapshot-ready", snapshot.releaseVersion);
    const onDegraded = (event: Event) => {
      const detail = (event as CustomEvent<{ reason?: string; artworkId?: string }>).detail;
      if (detail?.reason) recordExperienceDegradation(detail.reason, snapshot.releaseVersion, detail.artworkId);
    };
    window.addEventListener("artduo:experience-degraded", onDegraded);
    return () => window.removeEventListener("artduo:experience-degraded", onDegraded);
  }, [snapshot.releaseVersion]);
  const enteredAt = useRef<number | undefined>(undefined);
  const onMilestone = useCallback<NonNullable<ComponentProps<typeof ExperienceShell>["onMilestone"]>>(phase => {
    if (phase === "preface-actionable" || phase === "empty-actionable") {
      if (observeExperience && curationSource && curationSource !== "restore") {
        const elapsed = takeRealExperienceSubmissionMs();
        if (phase === "preface-actionable") sendAnonymousExperienceDuration(true, curationSource === "fresh" ? "fresh-to-preface" : "lookup-to-preface", elapsed);
        sendAnonymousExperienceDuration(true, phase === "preface-actionable" ? "submit-to-preface-actionable" : "submit-to-empty-actionable", elapsed);
      }
      return;
    }
    if (phase === "enter-activated") {
      if (observeExperience) enteredAt.current ??= performance.now();
      return;
    }
    recordExperienceMilestone(phase, snapshot.releaseVersion);
    if (phase === "first-artwork-actionable" && enteredAt.current !== undefined) {
      sendAnonymousExperienceDuration(observeExperience, "enter-to-first-artwork-actionable", performance.now() - enteredAt.current);
      enteredAt.current = undefined;
    }
  }, [curationSource, observeExperience, snapshot.releaseVersion]);
  return <ExperienceShell
    memoryHref={(active, unitId) => appPath(experienceHrefForPosition(active, { phase: "walk", unitId }))}
    sculptureWorks={sculptures.works}
    sculptureScenes={sculptures.scenes}
    sculptureNarrator={requestSculptureNarrative}
    handwritingProvider={handwritingProvider}
    initialPosition={routePosition}
    onDetail={onDetail}
    onPrepareDetail={prepareDetail}
    detailNavigation={detailNavigation ? { slow: detailNavigation.slow, onCancel: cancelDetail } : undefined}
    onMilestone={onMilestone}
    onPositionChange={onPositionChange}
    onRestart={onRestart}
    restartHref={restartHref}
    snapshot={narratedSnapshot}
  />;
}
