"use client";

import type { Work } from "@artduo/artpad";
import { artUrl, prepareArtpad, prepareBrushes } from "./artpad-assets";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import type { ExperienceEvent, ExperienceState } from "./state";
import type { DetailNavigation, ExhibitionSnapshot, NarrativeBlock } from "./types";
import { ArtworkStrip } from "./artwork-strip";
import { Room } from "./room";
import { ViewingControls } from "./viewing-controls";
import type { ViewingSession, ViewingPreference, ViewingPace } from "./viewing-session";
import { adjacentWarmUrls, experiencePrewarm, type ConnectionHint } from "./media-prewarm";
import { useRoomMotion } from "./room-motion";
import { roomImageCandidate } from "./room-assets";
import { useOverlayHistory } from "./use-overlay-history";
import { transitionSpeed, stageTransitionProfile } from "./stage-transition";

export function Walk({ snapshot, preface, onPrefaceVisibilityChange, state, dispatch, onDetail, detailNavigation, onMediaRetry, onArtworkReady, reducedMotion, mouseMotion = true, onMouseMotionChange, audioControl, viewingSession, onPreference, onCancelPreference, onReadingChange, onTogglePace, onClearObservations, storageAvailable, pace, interactiveWork, onSculptureInvitation }: {
  snapshot: ExhibitionSnapshot;
  preface: NarrativeBlock | null;
  onPrefaceVisibilityChange: (visible: boolean) => void;
  state: ExperienceState;
  dispatch: (event: ExperienceEvent) => void;
  onDetail: (artworkId: string) => void;
  detailNavigation?: DetailNavigation;
  onMediaRetry: (artworkId: string) => void;
  onArtworkReady: (unitId: string, preview: { image: HTMLImageElement; source: string }) => void;
  interactiveWork?: { title: string; work: Work; stop?: number; invite: boolean; open: (origin: "walk" | "route") => void };
  onSculptureInvitation?: () => void;
  reducedMotion: boolean;
  mouseMotion?: boolean;
  onMouseMotionChange?: (enabled: boolean) => void;
  audioControl?: ReactNode;
  viewingSession: ViewingSession;
  onPreference: (preference: ViewingPreference) => void;
  onCancelPreference: () => void;
  onReadingChange: (open: boolean) => void;
  onTogglePace: () => void;
  onClearObservations: () => void;
  storageAvailable: boolean;
  pace: ViewingPace;
}) {
  const index = snapshot.units.findIndex((unit) => unit.exhibition.unitId === state.unitId);
  const unit = snapshot.units[index >= 0 ? index : 0];
  const previousUnit = snapshot.units[index - 1];
  const nextUnit = snapshot.units[index + 1];
  const lookahead = pace !== "unhurried" ? snapshot.units[index + 2]?.media.previewUrl : undefined;
  const fromIndex = state.transitionFromUnitId ? snapshot.units.findIndex(candidate => candidate.exhibition.unitId === state.transitionFromUnitId) : -1;
  const origin = snapshot.units[fromIndex];
  const stage = snapshot.stages.find(candidate => candidate.id === unit?.stageId);
  const profile = stageTransitionProfile({ from: snapshot.stages.find(candidate => candidate.id === origin?.stageId),
    to: stage, fromIndex, toIndex: index, count: snapshot.units.length });
  const transition = { ...profile, wallMs: Math.round(profile.wallMs * transitionSpeed(pace)) };
  const motionEnabled = !reducedMotion && mouseMotion;
  useEffect(() => {
    experiencePrewarm.retain([...(lookahead ? [lookahead] : []), ...[previousUnit, unit, nextUnit].flatMap(candidate => candidate
      ? [candidate.media.previewUrl, candidate.media.depthMapUrl, candidate.media.backgroundUrl].filter((url): url is string => Boolean(url)) : [])]);
  }, [lookahead, previousUnit?.artwork.id, unit?.artwork.id, nextUnit?.artwork.id]);
  const [readySeq, setReadySeq] = useState<number>();
  const [roomReadySeq, setRoomReadySeq] = useState<number>();
  const [night, setNight] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    function restore() { try { setNight(localStorage.getItem("artduo.room-light.v1") === "night"); } catch { /* Private storage is optional. */ } }
    restore();
    window.addEventListener("storage", restore);
    return () => window.removeEventListener("storage", restore);
  }, []);
  function chooseLight(dark: boolean) {
    setNight(dark);
    try { localStorage.setItem("artduo.room-light.v1", dark ? "night" : "day"); } catch { /* Apply for this visit. */ }
  }
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exhibitionOpen, setExhibitionOpen] = useState(false);
  useEffect(() => { onPrefaceVisibilityChange(settingsOpen && exhibitionOpen); }, [settingsOpen, exhibitionOpen, onPrefaceVisibilityChange]);
  useEffect(() => () => onPrefaceVisibilityChange(false), [onPrefaceVisibilityChange]);
  const routeDialog = useRef<HTMLDialogElement>(null);
  const [routeOpen, setRouteOpen] = useState(false);
  const settingsRef = useRef<HTMLDialogElement>(null);
  const settingsTrigger = useRef<HTMLButtonElement>(null);
  const restoreSettingsFocus = useRef(true);
  const motion = useRoomMotion(reducedMotion, settingsOpen || routeOpen || state.overlay !== "none" || state.transitioning, mouseMotion);
  const closeSettings = useOverlayHistory(settingsOpen, sameView => {
    restoreSettingsFocus.current = sameView;
    setSettingsOpen(false); onReadingChange(false);
  });
  useEffect(() => {
    const dialog = settingsRef.current;
    if (!dialog) return;
    if (settingsOpen && !dialog.open) { restoreSettingsFocus.current = true; dialog.showModal(); }
    else if (!settingsOpen && dialog.open) { dialog.close(); if (restoreSettingsFocus.current) settingsTrigger.current?.focus({ preventScroll: true }); }
  }, [settingsOpen]);
  const arrival = useRef({ seq: state.transitionSeq, started: typeof performance === "undefined" ? 0 : performance.now() });
  if (arrival.current.seq !== state.transitionSeq) arrival.current = { seq: state.transitionSeq, started: performance.now() };
  const artworkReady = useCallback((id: string, timing: { rafMs: number; image: HTMLImageElement; source: string }) => {
    if (arrival.current.seq !== state.transitionSeq) return;
    setReadySeq(state.transitionSeq);
    onArtworkReady(id, timing);
    if (unit && id === unit.exhibition.unitId) window.dispatchEvent(new CustomEvent("artduo:artwork-ready", { detail: {
      artworkId: unit.artwork.id, durationMs: performance.now() - arrival.current.started, prewarmed: experiencePrewarm.ready(unit.media.previewUrl),
      seq: state.transitionSeq, rafMs: timing.rafMs,
    } }));
  }, [unit?.artwork.id, unit?.exhibition.unitId, unit?.media.previewUrl, onArtworkReady, state.transitionSeq]);
  const roomReady = useCallback((id: string) => {
    if (arrival.current.seq === state.transitionSeq && unit?.exhibition.unitId === id) setRoomReadySeq(state.transitionSeq);
  }, [state.transitionSeq, unit?.exhibition.unitId]);
  useEffect(() => {
    if (!state.transitioning) return;
    const complete = () => dispatch({ type: "RESTORE_TRANSITION", seq: state.transitionSeq });
    const frame = requestAnimationFrame(complete);
    return () => cancelAnimationFrame(frame);
  }, [state.transitioning, state.transitionSeq, dispatch]);
  const lightboxChanged = useCallback((expanded: boolean) => {
    dispatch({ type: expanded ? "OPEN_LIGHTBOX" : "CLOSE_OVERLAY" });
  }, [dispatch]);
  useEffect(() => {
    if (!unit || readySeq !== state.transitionSeq || !navigator.onLine) return;
    const wallPending = roomReadySeq !== state.transitionSeq;
    const urls = adjacentWarmUrls(nextUnit?.media, previousUnit?.media, {
      currentBackground: unit.media.backgroundUrl, lookahead, wallPending,
      connection: (navigator as Navigator & { connection?: ConnectionHint }).connection,
      reducedMotion,
      mouseMotion: mouseMotion && motion.depthInputAvailable,
    });
    const controller = new AbortController(), started = performance.now();
    const backgrounds = new Map([nextUnit, previousUnit].flatMap(candidate => candidate?.media.backgroundUrl
      ? [[candidate.media.backgroundUrl, roomImageCandidate(candidate.media.backgroundUrl, window.innerWidth, window.devicePixelRatio, candidate.media.backgroundUrlSmall)]] : []));
    const previews = [nextUnit?.media.previewUrl, lookahead, previousUnit?.media.previewUrl];
    void Promise.all(urls.map(url => experiencePrewarm.warm(url, controller.signal,
      backgrounds.get(url) ?? url, !previews.includes(url)))).then(results => {
      if (!wallPending && !controller.signal.aborted && urls.length) window.dispatchEvent(new CustomEvent("artduo:media-prewarmed", { detail: {
        artworkId: unit.artwork.id, nextArtworkId: nextUnit?.artwork.id, durationMs: performance.now() - started, prepared: results.filter(Boolean).length, requested: urls.length,
      } }));
    });
    return () => controller.abort();
  }, [lookahead, readySeq, roomReadySeq, state.transitionSeq, unit?.exhibition.unitId, unit?.media.backgroundUrl, previousUnit?.media.previewUrl, previousUnit?.media.depthMapUrl, previousUnit?.media.backgroundUrl, previousUnit?.media.backgroundUrlSmall, motion.depthInputAvailable, nextUnit?.media.previewUrl, nextUnit?.media.depthMapUrl, nextUnit?.media.backgroundUrl, nextUnit?.media.backgroundUrlSmall, reducedMotion, mouseMotion]);
  // Start once both the artwork and its wall are ready. Use the actual stop,
  // which may move when a sculpture is added to the route.
  const painting = interactiveWork?.work;
  const untilPainting = (interactiveWork?.stop ?? snapshot.units.length) - (index + 1);
  useEffect(() => {
    if (!painting || readySeq !== state.transitionSeq || roomReadySeq !== state.transitionSeq ||
        state.transitioning || state.overlay !== "none" || untilPainting > 2 || untilPainting < 0) return;
    const prepare = () => prepareArtpad(painting);
    prepare();
    document.addEventListener("visibilitychange", prepare);
    window.addEventListener("online", prepare);
    return () => {
      document.removeEventListener("visibilitychange", prepare);
      window.removeEventListener("online", prepare);
    };
  }, [painting, untilPainting, readySeq, roomReadySeq, state.transitionSeq, state.transitioning, state.overlay]);
  const prepareInvitation = () => { if (painting) prepareArtpad(painting); };
  const markMediaFailed = useCallback(() => {
    window.dispatchEvent(new CustomEvent("artduo:experience-degraded", { detail: { reason: "artwork-media-unavailable", artworkId: unit.artwork.id } }));
    if (unit) dispatch({ type: "MEDIA_FAILED", artworkId: unit.artwork.id });
  }, [dispatch, unit?.artwork.id]);
  if (!unit) return null;
  return <div className={`experience-walk ${state.transitioning ? "is-transitioning" : ""}`} data-stage-motion={motionEnabled ? "on" : "off"}>
    <button ref={settingsTrigger} className="experience-settings-trigger" aria-label="观展设置" aria-haspopup="dialog" aria-expanded={settingsOpen}
      onClick={() => { setSettingsOpen(true); onReadingChange(true); }} type="button"><span aria-hidden="true">•••</span></button>
    <dialog ref={settingsRef} className="experience-settings-panel" aria-label="观展设置" onCancel={event => { event.preventDefault(); closeSettings(); }}
      onKeyDown={event => event.stopPropagation()} onClick={event => {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.target === event.currentTarget && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) closeSettings();
      }}>
      <header><h2>观展设置</h2><button autoFocus aria-label="关闭观展设置" onClick={closeSettings} type="button">×</button></header>
      <fieldset className="artduo-light-choice"><legend>展厅灯光</legend>
        <button type="button" aria-pressed={!night} onClick={() => chooseLight(false)}>白厅</button>
        <button type="button" aria-pressed={night} onClick={() => chooseLight(true)}>夜展</button>
      </fieldset>
      <label className="experience-motion-choice"><span>画面轻动<small>{reducedMotion ? "已遵循系统的减少动态效果设置" : "移动鼠标或轻拖空墙，感受展厅视差"}</small></span>
        <input type="checkbox" checked={mouseMotion && !reducedMotion} disabled={reducedMotion} onChange={event => onMouseMotionChange?.(event.target.checked)} /></label>
      {audioControl ? <div className="experience-settings-audio">{audioControl}
        <small>切到后台会关闭环境音，返回后可手动开启。</small>
      </div> : null}
      {motion.available ? <button aria-pressed={motion.enabled} className="experience-settings-motion" disabled={!mouseMotion || motion.state === "requesting"}
        onClick={() => void motion.toggle()} type="button">{!mouseMotion ? "先开启画面轻动" : motion.state === "requesting" ? "正在开启感应" : motion.enabled ? "关闭手机感应" : "开启手机感应"}</button> : null}
      {motion.message ? <p role="status">{motion.message}</p> : null}
      <details className="experience-settings-exhibition" onToggle={event => setExhibitionOpen(event.currentTarget.open)}><summary>本次展览</summary>
        <p className="experience-eyebrow">{snapshot.units.length} 件作品</p>
        {preface ? <p className="experience-presented-preface">{preface.text}</p> : <p className="experience-narrative-pending" role="status">这次展览正在展开。</p>}
        <ViewingControls session={viewingSession} onPreference={onPreference} onCancel={onCancelPreference} onTogglePace={onTogglePace} onClear={onClearObservations} storageAvailable={storageAvailable} />
      </details>
    </dialog>
    <dialog ref={routeDialog} className="artduo-gallery-dialog" aria-label="本场作品" onKeyDown={event => event.stopPropagation()}
      onClose={() => { setRouteOpen(false); onReadingChange(false); }}>
      <header><h2>本场作品</h2><button type="button" onClick={() => routeDialog.current?.close()}>关闭</button></header>
      {routeOpen ? <ArtworkStrip units={snapshot.units} current={unit.exhibition.unitId} onSelect={selected => {
        routeDialog.current?.close();
        dispatch({ type: "SELECT_UNIT", unitId: selected.exhibition.unitId });
      }} /> : null}
      {routeOpen && interactiveWork && <button className="artpad-invitation" type="button" onFocus={prepareBrushes} onPointerEnter={prepareBrushes} onPointerDown={prepareBrushes} onClick={() => {
        routeDialog.current?.close(); interactiveWork.open("route");
      }}>
        <img src={artUrl(interactiveWork.work)} alt="" />
        <span><strong>互动作品 · {interactiveWork.title}</strong>这幅画，可以由你继续。</span>
        <span aria-hidden="true">→</span>
      </button>}
    </dialog>
    <Room night={night} previousUnit={previousUnit}
      routeNavigation={snapshot.units.length > 1 || interactiveWork ? <button type="button" className="artduo-route-trigger" aria-label={`查看本场作品，第 ${index + 1} 件，共 ${snapshot.units.length} 件`}
        disabled={!mounted} aria-busy={!mounted} aria-haspopup="dialog"
        onClick={() => { if (interactiveWork) prepareBrushes(); setRouteOpen(true); onReadingChange(true); routeDialog.current?.showModal(); }}>
        {String(index + 1).padStart(2, "0")} / {String(snapshot.units.length).padStart(2, "0")} ⌄
      </button> : undefined}
      count={snapshot.units.length}
      entryHref={`/?${new URLSearchParams({ view: "experience", query: snapshot.query }).toString()}`}
      index={index}
      mediaFailed={state.failedMediaIds.includes(unit.artwork.id)}
      onDetail={() => onDetail(unit.artwork.id)}
      detailNavigation={detailNavigation}
      onNext={() => dispatch({ type: "NEXT" })}
      invitation={onSculptureInvitation
        ? <button className="experience-sculpture-invitation" onClick={onSculptureInvitation} type="button">看一件雕塑</button>
        : interactiveWork?.invite && <button className="experience-paint-invitation" type="button"
            aria-haspopup="dialog" aria-label={`试着画一笔 · ${interactiveWork.title}`}
            onFocus={prepareInvitation} onPointerEnter={prepareInvitation} onPointerDown={prepareInvitation} onClick={() => interactiveWork.open("walk")}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
              <path d="M10 14 20 3q2-1 1 2L13 17M10 14c-5-1-3 6-8 7 6 1 12 0 11-4Z" />
            </svg>试着画一笔
          </button>}
      onLightboxNext={() => dispatch({ type: "LIGHTBOX_NEXT" })}
      onLightboxPrevious={() => dispatch({ type: "LIGHTBOX_PREVIOUS" })}
      onLightboxRestore={artworkId => dispatch({ type: "LIGHTBOX_RESTORE", artworkId })}
      onMediaFailed={markMediaFailed}
      onLightboxChange={lightboxChanged}
      onArtworkReady={artworkReady}
      onRoomReady={roomReady}
      onPrevious={() => dispatch({ type: "PREVIOUS" })}
      onRetryMedia={() => onMediaRetry(unit.artwork.id)}
      onTogglePlaque={() => dispatch({ type: state.overlay === "plaque" ? "CLOSE_OVERLAY" : "OPEN_PLAQUE" })}
      plaqueOpen={state.overlay === "plaque"}
      reducedMotion={reducedMotion}
      motion={motion}
      mouseMotion={mouseMotion}
      stageLabel={stage?.label}
      stage={stage}
      transitioning={state.transitioning}
      transition={transition}
      transitionSeq={state.transitionSeq}
      unit={unit}
      pace={pace}
    />
    <div aria-live="polite" className="sr-only">正在观看第 {index + 1} 件，共 {snapshot.units.length} 件作品：{unit.artwork.metadata.title}</div>
  </div>;
}
