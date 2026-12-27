"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { appPath, ARTWORK_SOURCE_LABELS } from "@artduo/contracts";

import { readArtworkMemories, saveArtworkMemory } from "./artwork-memories";
import { ArtworkStrip } from "./artwork-strip";
import { createShareCard, downloadShareCard } from "./share-card";
import type { ExperienceUnit, NarrativeBlock } from "./types";
import { recordedArtworkCreditLines } from "./artwork-credits";
import { displaySourceCredit } from "./reading-copy";
import { observeClosingImage, type ClosingImageState } from "./closing-image";

export function Closing({ closing, omittedUnitCount, lastUnit, units, originalNote, exhibitionId, memoryHref, onPick, selectionReady = true, reducedMotion, onRevisit, onRestart, keepsake, painting, noScriptText, lookback }: {
  closing: NarrativeBlock | null;
  omittedUnitCount: number;
  lastUnit?: ExperienceUnit;
  units?: ExperienceUnit[];
  originalNote?: string;
  exhibitionId?: string;
  selectionReady?: boolean;
  onPick?: (unitId: string) => void;
  memoryHref?: (unitId: string) => string;
  reducedMotion: boolean;
  onRevisit: () => void;
  onRestart: () => void;
  keepsake?: ReactNode;
  painting?: { title: string; resume: boolean; open: () => void };
  noScriptText?: string;
  lookback?: { title: string; src: string };
}) {
  const [shareState, setShareState] = useState<"idle" | "generating" | "ready" | "failed">("idle");
  const [picked, setPicked] = useState(lastUnit?.exhibition.unitId);
  const selected = units?.find(unit => unit.exhibition.unitId === picked) ?? lastUnit;
  // Drafts use the same exhibition/work identity as saved memories. Switching
  // the selected image must never carry another painting's note into a save.
  const memoryId = JSON.stringify([exhibitionId, selected?.artwork.id]);
  const [notes, setNotes] = useState(() => new Map<string, string>());
  const note = notes.get(memoryId) ?? originalNote ?? "";
  useEffect(() => {
    if (!exhibitionId || !units?.length) return;
    try {
      const ids = new Set(units.map(unit => JSON.stringify([exhibitionId, unit.artwork.id])));
      const existing = readArtworkMemories(localStorage).filter(item => ids.has(item.id));
      if (existing.length) setNotes(drafts => {
        const next = new Map(drafts);
        for (const item of existing) if (!next.has(item.id)) next.set(item.id, item.note);
        return next;
      });
    } catch { /* Storage may be disabled. Keep in-memory editing and card export available. */ }
  }, [exhibitionId, units]);
  const [saved, setSaved] = useState<"idle" | "saved" | "failed">("idle");
  function changed() { setSaved("idle"); setShareState("idle"); setCopied(false); }
  function save() {
    if (!selected || !exhibitionId || !memoryHref) return;
    try {
      saveArtworkMemory(localStorage, { id: memoryId, title: selected.artwork.metadata.title,
        note: note.trim(), detail: selected.closingObservation?.text, image: selected.media.previewUrl, href: memoryHref(selected.exhibition.unitId), savedAt: Date.now() });
      setSaved("saved");
    } catch { setSaved("failed"); }
  }
  const [copied, setCopied] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const lookbackButton = useRef<HTMLButtonElement>(null);
  const lookbackDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = lookbackDialog.current;
    if (enlarged && dialog && !dialog.open) dialog.showModal();
  }, [enlarged]);
  const current = useRef(true);
  useEffect(() => { current.current = true; return () => { current.current = false; }; }, []);
  const imageRef = useRef<HTMLImageElement>(null);
  const previewUrl = selected?.media.previewUrl;
  const [image, setImage] = useState<ClosingImageState & { url: string }>();
  const currentImage = image?.url === previewUrl ? image : undefined;
  const imageState = previewUrl ? currentImage?.state ?? "loading" : "failed";
  const verified = selected?.artwork.media?.verifiedRemoteImage;
  const imageRatio = currentImage?.state === "ready" ? currentImage.ratio
    : verified ? verified.width / verified.height : undefined;
  useEffect(() => {
    if (!imageRef.current || !previewUrl) return;
    return observeClosingImage(imageRef.current, value => setImage({ url: previewUrl, ...value }));
  }, [previewUrl]);
  const closingText = closing?.text ?? "";
  const credits = selected ? recordedArtworkCreditLines(selected) : undefined;
  const cardLine = originalNote !== undefined ? note.trim() : closingText;
  const fallbackText = [selected?.artwork.metadata.title, credits?.artistLine, ...(credits?.details ?? []), cardLine].filter(Boolean).join(" · ");
  async function share() {
    if (!selected || !closing || shareState === "generating") return;
    setShareState("generating");
    try {
      const blob = await createShareCard({
        imageUrl: selected.media.previewUrl || selected.media.fullUrl,
        displayedImage: imageRef.current,
        fallbackImageUrl: selected.media.fullUrl,
        artworkTitle: selected.artwork.metadata.title,
        artistLine: credits?.artistLine ?? "",
        creditLines: credits?.details,
        sourceLabel: displaySourceCredit(selected.artwork.metadata.creditLine) ?? ARTWORK_SOURCE_LABELS[selected.artwork.source],
        closingLine: cardLine,
      });
      if (!current.current) return;
      downloadShareCard(blob);
      setShareState("ready");
    } catch {
      if (!current.current) return;
      setShareState("failed");
      window.dispatchEvent(new CustomEvent("artduo:experience-degraded", { detail: { reason: "share-card-generation-failed", artworkId: selected.artwork.id } }));
    }
  }
  async function copyText() {
    try {
      await navigator.clipboard.writeText(fallbackText);
      setCopied(true);
    } catch {
      setShareState("failed");
    }
  }
  return <section className="experience-closing" aria-labelledby="experience-closing-title" style={imageRatio ? { "--closing-aspect": imageRatio } as CSSProperties : undefined}>
    {selected ? <figure className="experience-closing-artwork">
      <div className="experience-closing-image" data-image-state={imageState}>
        {previewUrl ? <img ref={imageRef} alt={selected.artwork.metadata.title} crossOrigin="anonymous" src={previewUrl} /> : null}
        {imageState === "failed" ? <p role="status">作品图片暂时无法显示</p> : null}
      </div>
      <figcaption>{selected.artwork.metadata.title}
        {credits?.artistLine ? <span>{credits.artistLine}</span> : null}
        {credits?.details.map(line => <span key={line}>{line}</span>)}
      </figcaption>
    </figure> : null}
    <div className="experience-closing-copy">
    <p className="experience-eyebrow">本次观展结束</p>
    {closing ? <h1 id="experience-closing-title">{closingText}</h1> : noScriptText
      ? <div id="experience-closing-title">
        <p className="experience-narrative-pending" role="status">正在收拢这段观看。</p>
        <noscript><style>{`#experience-closing-title > .experience-narrative-pending { display: none; }`}</style><h1>{noScriptText}</h1></noscript>
      </div>
      : <p id="experience-closing-title" className="experience-narrative-pending" role="status">正在收拢这段观看。</p>}
    {closing && lookback ? <>
      <button type="button" className="experience-closing-lookback" aria-haspopup="dialog" ref={lookbackButton}
        onClick={() => setEnlarged(true)}>
        <img src={lookback.src} alt="" />
        <span>{lookback.title}</span>
      </button>
      {enlarged ? <dialog ref={lookbackDialog} className="experience-closing-lookback-dialog" aria-labelledby="experience-lookback-title"
        onClose={() => { setEnlarged(false); lookbackButton.current?.focus({ preventScroll: true }); }}>
        <button type="button" autoFocus onClick={() => lookbackDialog.current?.close()}>关闭放大图</button>
        <img src={lookback.src} alt="" />
        <p id="experience-lookback-title">{lookback.title}</p>
      </dialog> : null}
    </> : null}
    {Boolean(units?.length) && units && memoryHref ? <fieldset className="artduo-memory-composer" aria-busy={!selectionReady} disabled={!selectionReady || shareState === "generating"}>
      <legend>选一幅想留下的画</legend>
      {units.length > 1 ? <ArtworkStrip units={units} current={selected?.exhibition.unitId ?? ""} onSelect={unit => {
        setPicked(unit.exhibition.unitId); onPick?.(unit.exhibition.unitId); changed();
      }} /> : null}
      <label>写给此刻的自己<textarea maxLength={240} rows={2} value={note} onChange={event => {
        const value = event.target.value;
        setNotes(drafts => new Map(drafts).set(memoryId, value));
        changed();
      }} /></label>
      <button type="button" onClick={save}>留在我的长廊</button>
      <small role="status">{saved === "saved" ? "已保存，可从入口打开我的长廊。" : saved === "failed" ? "本设备暂时无法保存，可以导出分享图。" : "留念仅保存在当前浏览器。"}</small>
      {saved === "saved" ? <a className="memory-open" href={appPath("/memories")}>打开我的长廊</a> : null}
    </fieldset> : <p className="experience-closing-meta">可以回看，也可以把最后一件作品保存下来。</p>}
    <div className="experience-closing-actions">
      <button onClick={onRevisit} type="button">回看最后一件</button>
      {painting && <button type="button" aria-haspopup="dialog" onClick={painting.open}>
        {painting.resume ? "继续画" : "试画"}《{painting.title}》
      </button>}
      <button onClick={onRestart} type="button">重新选一组</button>
      <button disabled={!lastUnit || !closing || shareState === "generating"} onClick={() => void share()} type="button">{shareState === "generating" ? "正在保存…" : shareState === "ready" ? "已保存分享图" : "保存分享图"}</button>
    </div>
    {keepsake}
    {shareState === "failed" ? <div className="experience-share-fallback" role="status">
      <p>分享图暂时无法生成。可以重试，或复制这段文字：</p>
      <p>{fallbackText}</p>
      <button onClick={() => void share()} type="button">重试生成</button>
      <button onClick={() => void copyText()} type="button">{copied ? "已复制" : "复制文字卡"}</button>
    </div> : null}
    {omittedUnitCount > 0 ? <p className="experience-omitted-note">有 {omittedUnitCount} 件记录暂不可用，已保留其余作品顺序。</p> : null}
    </div>
  </section>;
}
