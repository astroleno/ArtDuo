"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributeReferrerPolicy } from "react";
import type { DetailNavigation, ExperienceUnit, NarrativeBlock } from "./types";
import type { RoomPlaqueSize } from "./layout";
import { recordedArtistName } from "./artwork-credits";
import { displaySourceCredit, sameReadingText } from "./reading-copy";
import { prepareReadingImage } from "./reading-image";
import { moveArtworkImage } from "./artwork-transition";
import { paintingComparison } from "./painting-pair";
import { useOverlayHistory } from "./use-overlay-history";

function ReadingNote({ note, caption, focus }: { note?: NarrativeBlock; caption: NarrativeBlock; focus?: NonNullable<ExperienceUnit["comparison"]>["focus"] }) {
  const [visible] = useState(note?.text.trim() ? note : caption);
  // Keep the note steady while reading. A general fallback may describe an
  // unrelated corner of the painting. Prefer the requested visible detail.
  const text = focus && visible.source === "fallback" && !visible.text.includes(focus.detail)
    ? focus.detail + "。" : visible.text;
  const match = focus && (text.includes(focus.detail) ? focus.detail : text.includes(focus.label) ? focus.label : undefined);
  const offset = match ? text.indexOf(match) : -1;
  const extra = note?.text.trim() && caption.source === "grounded" && !sameReadingText(text, caption.text);
  return <>
    {focus && <p className="experience-reading-focus">看{focus.label}{!text.includes(focus.detail) && <span>{focus.detail}</span>}</p>}
    <p className="experience-reading-note" data-narrative-source={visible.source}>{match && text.length > match.length + 1
      ? <>{text.slice(0, offset)}<mark>{match}</mark>{text.slice(offset + match.length)}</> : text}</p>
    {extra ? <details className="experience-source-description"><summary>馆藏说明</summary><p className="experience-caption">{caption.text}</p></details> : null}
  </>;
}

function LabelLines({ title, artistName, yearLabel, opening = false }: { title: string; artistName?: string; yearLabel?: string; opening?: boolean }) {
  return <>
    <strong>{title}</strong>
    {artistName ? <span className="experience-plaque-artist">{artistName}</span> : null}
    {opening || yearLabel ? <span className="experience-plaque-period" role={opening ? "status" : undefined}>{opening ? "正在打开… · 取消" : yearLabel}</span> : null}
    {!opening ? <small className="artduo-read-cue">读展签 ›</small> : null}
  </>;
}

export type PlaqueArtwork = Pick<ExperienceUnit, "displayCredits" | "caption" | "curatorNote" | "media" | "appearance" | "spatialFraming" | "visibleSubjects" | "comparison"> & { artwork: Pick<ExperienceUnit["artwork"], "id" | "metadata"> };

function PairCaption({ side, title, detail }: { side: string; title: string; detail?: string }) {
  return <div className="experience-pair-credit">
    <div><small>{side}</small><span title={title}>{title}</span></div>
    {detail && <strong>{detail}</strong>}
  </div>;
}

function PairReading({ id, previous, comparison }: { id: string; previous: ExperienceUnit; comparison: NonNullable<ReturnType<typeof paintingComparison>> }) {
  const [failed, setFailed] = useState(false);
  return <section id={id} className="experience-pair" aria-label="画面之间">
    <figure>
      {failed ? <svg width="56" height="46" viewBox="0 0 56 46" fill="none" stroke="currentColor" aria-hidden="true">
        <rect x="1" y="1" width="54" height="44" rx="2"/><path d="M2 36 18 19 31 32 39 25 54 40"/><circle cx="39" cy="12" r="4"/>
      </svg> :
        <img src={previous.media.previewUrl} crossOrigin="anonymous" alt="上一幅作品的预览" onError={() => setFailed(true)} />}
      <figcaption aria-live="polite"><PairCaption side={failed ? "上一幅 · 预览暂不可用" : "上一幅"} title={previous.artwork.metadata.title} detail={comparison.left} /></figcaption>
    </figure>
    <p aria-live="polite">{comparison.question}</p>
  </section>;
}

export function Plaque({ previousUnit, readingMotion = false, unit, previewSource, backgroundSource, expanded, onToggle, onDetail, detailNavigation, onSizeChange, measureWidth = 188, artworkKind = "painting", referrerPolicy }: {
  previousUnit?: ExperienceUnit;
  readingMotion?: boolean;
  unit: PlaqueArtwork;
  previewSource?: string;
  backgroundSource?: string;
  expanded: boolean;
  onToggle: () => void;
  onDetail?: () => void;
  artworkKind?: "painting" | "sculpture";
  referrerPolicy?: HTMLAttributeReferrerPolicy;
  detailNavigation?: DetailNavigation;
  onSizeChange?: (size: RoomPlaqueSize) => void;
  measureWidth?: number;
}) {
  const artwork = unit.artwork;
  const metadata = artwork.metadata;
  const artistName = recordedArtistName(unit);
  const yearLabel = metadata.yearLabel?.trim() ? metadata.yearLabel : undefined;
  const dimensions = metadata.dimensions?.trim() ? metadata.dimensions : undefined;
  const labelLines = { title: metadata.title, artistName, yearLabel };
  const byline = [artistName, yearLabel].filter(Boolean).join(" · ");
  const [readingImage, setReadingImage] = useState<{ url: string; state: "ready" | "failed"; compact: boolean }>();
  const [imageAttempt, setImageAttempt] = useState(0);
  const [retryingImage, setRetryingImage] = useState(false);
  const readingImageRef = useRef<HTMLImageElement>(null);
  const readingBodyRef = useRef<HTMLDivElement>(null);
  const previewUrl = previewSource ?? unit.media.previewUrl;
  const readingImageState = readingImage?.url === previewUrl ? readingImage.state : "loading";
  const opening = expanded && readingImageState === "loading";
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const actionId = useId();
  const pairId = useId();
  const [comparedId, setComparedId] = useState<string>();
  const canCompare = expanded && artworkKind === "painting" && previousUnit && previousUnit.artwork.id !== artwork.id
    && readingImageState === "ready" && !detailNavigation;
  const comparison = canCompare && comparedId === artwork.id ? paintingComparison(previousUnit, unit) : undefined;
  useEffect(() => { if (!expanded) setComparedId(undefined); }, [expanded]);
  const readerBounds = useRef<DOMRect | undefined>(undefined);
  const closeReader = useOverlayHistory(expanded, () => { detailNavigation?.onCancel(); onToggle(); });
  useLayoutEffect(() => {
    if (!onSizeChange) return;
    let disposed = false;
    const measure = () => {
      if (disposed || !measureRef.current) return;
      const height = Math.ceil(measureRef.current.getBoundingClientRect().height) + 1;
      onSizeChange({ width: measureWidth, height });
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (measureRef.current) observer?.observe(measureRef.current);
    document.fonts?.addEventListener("loadingdone", measure);
    void document.fonts?.ready.then(measure);
    return () => { disposed = true; observer?.disconnect(); document.fonts?.removeEventListener("loadingdone", measure); };
  }, [metadata.title, artistName, yearLabel, measureWidth, onSizeChange]);
  useEffect(() => {
    if (!expanded) { setReadingImage(undefined); setRetryingImage(false); return; }
    const image = readingImageRef.current;
    if (!image) return;
    const controller = new AbortController();
    // Decode the actual reading image while the gallery stays visible. A
    // completed download alone can still produce an empty first modal paint.
    void prepareReadingImage(image, controller.signal).then(state => {
      if (!controller.signal.aborted && state) {
        setReadingImage(previous => ({ url: previewUrl, state, compact: state === "failed" || previous?.url === previewUrl && previous.compact === true }));
        setRetryingImage(false);
      }
    });
    return () => controller.abort();
  }, [previewUrl, expanded, imageAttempt]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const wallImage = triggerRef.current?.closest(".experience-room")?.querySelector<HTMLImageElement>(".immersive-preview-image");
    if (expanded && readingImageState !== "loading" && !dialog.open) {
      const from = wallImage?.getBoundingClientRect();
      dialog.showModal();
      readerBounds.current = readingImageRef.current?.getBoundingClientRect();
      if (from && readingMotion && readingImageRef.current) moveArtworkImage(readingImageRef.current, from, "reader");
      // A closed dialog has no scroll box; reset only after it is laid out.
      if (readingBodyRef.current) readingBodyRef.current.scrollTop = 0;
    }
    else if (!expanded && dialog.open) {
      dialog.close();
      if (wallImage && readerBounds.current && readingMotion) moveArtworkImage(wallImage, readerBounds.current, "wall");
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, [expanded, readingImageState, readingMotion]);
  return <><section className="experience-plaque" aria-label={`展签：${metadata.title}`}>
    <button ref={triggerRef} aria-describedby={actionId} aria-expanded={expanded} aria-busy={opening} aria-haspopup="dialog" className="experience-plaque-heading" onClick={onToggle} type="button">
      <LabelLines {...labelLines} opening={opening} />
    </button>
    <span className="sr-only" id={actionId}>{opening ? "正在打开完整展签，点击取消" : "展开完整展签"}</span>
    <dialog ref={dialogRef} aria-labelledby={comparison ? undefined : titleId} aria-label={comparison ? "画作对照" : undefined}
      className="experience-reading-layer" data-comparing={comparison ? "true" : undefined}
      data-image-layout={!comparison && readingImage?.url === previewUrl && readingImage.compact ? "compact" : "full"} onCancel={(event) => { event.preventDefault(); closeReader(); }}>
      <div className="experience-reading-header">
        {canCompare ? <button className="experience-pair-toggle" type="button" aria-label={comparison ? "收起对照（与上一幅对照）" : "与上一幅对照"} aria-expanded={!!comparison}
          aria-controls={comparison ? pairId : undefined} onClick={() => setComparedId(comparison ? undefined : artwork.id)}>
          <svg width="19" height="16" viewBox="0 0 19 16" fill="none" stroke="currentColor" aria-hidden="true">
            <rect x="1" y="3" width="7" height="10" rx=".6"/><rect x="11" y="3" width="7" height="10" rx=".6"/>
          </svg>
          {comparison ? "收起对照" : "与上一幅对照"}
        </button> : <span>作品资料</span>}
        <button autoFocus onClick={closeReader} type="button">返回{artworkKind === "sculpture" ? "雕塑" : "画作"} <span aria-hidden="true">×</span></button>
      </div>
      {comparison && previousUnit && <PairReading id={pairId} key={previousUnit.artwork.id} previous={previousUnit} comparison={comparison} />}
      <div className="experience-reading-artwork" data-image-state={readingImageState} data-artwork-kind={artworkKind} style={artworkKind === "sculpture" && expanded && readingImageState !== "failed" && unit.media.backgroundUrl ? { backgroundImage: `url(${backgroundSource ?? unit.media.backgroundUrl})` } : undefined}>
        {expanded ? <img key={`${previewUrl}:${imageAttempt}`} ref={readingImageRef} crossOrigin="anonymous" referrerPolicy={referrerPolicy} alt={`阅读时参照《${metadata.title}》`} decoding="sync" src={previewUrl} style={readingImageState === "failed" ? { display: "none" } : undefined} /> : null}
        {comparison && <PairCaption side="这一幅" title={metadata.title} detail={comparison.right} />}
        {readingImageState === "failed" ? <><p role="status">图片暂不可用，资料仍可阅读。</p><button className="experience-reading-retry" disabled={retryingImage} onClick={() => { setRetryingImage(true); setImageAttempt(attempt => attempt + 1); }} type="button">{retryingImage ? "正在重试…" : "重试图片"}</button></> : null}
      </div>
      <div key={artwork.id} ref={readingBodyRef} className="experience-reading-body" hidden={!!comparison} role="region" aria-label="作品文字" tabIndex={0}>
      <h2 id={titleId}>{metadata.title}</h2>
      {byline ? <p className="experience-reading-byline">{byline}</p> : null}
      <div className="experience-plaque-detail">
      {expanded ? <ReadingNote key={artwork.id} note={unit.curatorNote} caption={unit.caption} focus={unit.comparison?.focus} /> : null}
      <dl>
        {[
          ["出版", unit.displayCredits?.publishers.join("; ")],
          ["媒材", metadata.medium], ["文化", metadata.culture], ["部门", metadata.department],
          ["馆方尺寸", dimensions], ["来源", displaySourceCredit(metadata.creditLine)],
        ].filter((entry): entry is [string, string] => Boolean(entry[1])).map(([label, value]) => <div key={label}><dt>{label}</dt><dd style={{ whiteSpace: "pre-line" }}>{value}</dd></div>)}
      </dl>
      <p className="experience-rationale">{artworkKind === "sculpture" ? "雕塑" : "画作"}按屏幕适配，展厅中的大小不代表原作实际尺寸。</p>
      <div className="experience-plaque-actions">
        {onDetail ? <button className="experience-text-button" onClick={onDetail} disabled={Boolean(detailNavigation)} aria-busy={Boolean(detailNavigation)} type="button">{detailNavigation ? "正在打开资料…" : "更多作品资料"}</button> : null}
        {detailNavigation ? <button className="experience-text-button" onClick={detailNavigation.onCancel} type="button">取消打开资料</button> : null}
        {metadata.objectUrl ? <a className="experience-text-button" href={metadata.objectUrl} rel="noreferrer" target="_blank">馆藏来源</a> : null}
      </div>
      {detailNavigation ? <p className="experience-detail-status" role="status">{detailNavigation.slow ? "资料准备得有些慢。你可以取消，继续看这件作品。" : "正在准备作品资料，画作仍可继续观看。"}</p> : null}
      </div>
      </div>
    </dialog>
  </section>
  {onSizeChange ? <div className="experience-plaque-measure" aria-hidden="true">
    <div ref={measureRef} className="experience-plaque-heading" style={{ width: measureWidth }}><LabelLines {...labelLines} /></div>
  </div> : null}
  </>;
}
