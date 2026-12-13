"use client";

import { isWork, works, workIds } from "@artduo/artpad";
import { listCreations, removeCreation, type Creation } from "./artpad-collection";
import { ArtpadRoom, type Painting } from "./artpad-room";
import { artUrl, prepareArtpad, prepareBrushes } from "./artpad-assets";
import { appPath } from "@artduo/contracts";
import { useEffect, useRef, useState } from "react";
import { readArtworkMemories, removeArtworkMemory, type ArtworkMemory } from "./artwork-memories";
import { copyMemories, currentGallery, previousGalleries, transferType } from "./memory-transfer";

function nextVisit(item: ArtworkMemory) {
  const detail = typeof item.detail === "string" && item.detail.trim();
  const seed = detail ? detail.replace(/[。！？]+$/u, "") : item.title;
  const subject = detail ? "让我停下来的是" : "我上次看了";
  return `${subject}「${seed.slice(0, 90)}」。想沿着这个线索，再看几幅不同的作品。`;
}

export function MemoryGallery({ disabled, initiallyOpen, onDraft }: {
  disabled: boolean; initiallyOpen?: boolean; onDraft: (draft: string) => void;
}) {
  const [memories, setMemories] = useState<ArtworkMemory[]>([]);
  const [creations, setCreations] = useState<Creation[]>([]);
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<Painting>();
  const [editing, setEditing] = useState<Creation>();
  const [removing, setRemoving] = useState<string>();
  const [drawingError, setDrawingError] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const [message, setMessage] = useState("");
  const [origin, setOrigin] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const source = useRef<{ tab: Window; origin: string } | undefined>(undefined);
  const legacy = previousGalleries.includes(origin);
  function refresh() {
    try { setMemories(readArtworkMemories(localStorage)); setError(false); }
    catch { setError(true); }
  }
  useEffect(() => {
    refresh();
    setOrigin(location.origin);
    if (initiallyOpen) {
      const params = new URLSearchParams(location.search);
      const piece = params.get("paint");
      const paper = piece === "paper";
      const from = params.get("from");
      const donor = isWork(from) ? from : undefined;
      const sample = params.get("sample") ?? "";
      const tool = params.get("tool");
      if (piece === "all" || paper || isWork(piece)) setPicking(true);
      if (isWork(piece) || paper) setChosen({
        work: isWork(piece) ? piece : donor ?? "starry",
        paper, donor, initialSlot:/^[1-4]$/.test(sample) ? Number(sample)-1 : 0,
        startSampling: tool === "sample" || (tool !== "brush" && (paper || !!donor)),
      });
      setOpen(true);
      dialog.current?.showModal();
    }
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("pageshow", refresh); };
  }, [initiallyOpen]);
  useEffect(() => {
    if (!open) return;
    const receive = (event: MessageEvent) => {
      const from = source.current;
      if (event.data?.type !== transferType) return;
      if (legacy && event.origin === currentGallery && event.source === window.opener && event.data.done === true) {
        setMessage("主站已收到留念，可以回到原来的标签页。");
        return;
      }
      if (origin !== currentGallery || !from || event.source !== from.tab || event.origin !== from.origin) return;
      try {
        const { copied, skipped } = copyMemories(localStorage, readArtworkMemories(localStorage), event.data.items);
        setMessage(`已带回 ${copied} 条留念，已有的笔记保持原样。${skipped ? `另有 ${skipped} 条无法导入，可在原入口查看。` : ""}`);
        from.tab.postMessage({ type: transferType, done: true }, from.origin);
        source.current = undefined;
      } catch { setMessage("未能全部保存，请检查本机存储空间后重试。"); }
      refresh();
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [origin, legacy, open]);
  useEffect(() => {
    if (!open || editing || chosen) return;
    let current = true;
    listCreations().then(items => {
      if (current) { setCreations(items); setDrawingError(false); }
    }, () => { if (current) setDrawingError(true); });
    return () => { current = false; };
  }, [open, editing, chosen]);
  async function removeDrawing(id: string) {
    if (removing !== id) { setRemoving(id); return; }
    try {
      await removeCreation(id);
      setCreations(rows => rows.filter(row => row.id !== id)); setRemoving(undefined);
    } catch { setDrawingError(true); }
  }
  function recover(site: string) {
    const tab = window.open(site + appPath("/memories"), "_blank");
    source.current = tab ? { tab, origin: site } : undefined;
    setMessage(tab ? "在打开的旧长廊中确认要带回的留念。" : "请允许打开旧长廊的标签页，再试一次。");
  }
  function send() {
    if (!window.opener || window.opener.closed) {
      setMessage("请先在主站的「我的长廊」中选择找回旧留念。"); return;
    }
    window.opener.postMessage({ type: transferType, items: memories }, currentGallery);
    setMessage("等待主站确认。如无响应，请从主站重新打开旧长廊。");
  }
  function remove(id: string) {
    try { removeArtworkMemory(localStorage, id); refresh(); }
    catch { setError(true); }
  }
  return <><button type="button" disabled={disabled || !origin} aria-busy={!origin} className="memory-gallery-trigger" aria-haspopup="dialog"
    onClick={() => { refresh(); setOpen(true); dialog.current?.showModal(); }}>我的长廊</button>
    <dialog ref={dialog} className="artduo-gallery-dialog memory-dialog" aria-label="我的长廊" data-picking={picking} onClose={() => {
      source.current = undefined; setMessage(""); setOpen(false); setRemoving(undefined); setPicking(false);
    }}>
      <header><h2>我的长廊</h2><a href={appPath("/experience/sculptures")} className="artpad-sculpture-link">雕塑厅</a><button type="button" onClick={() => dialog.current?.close()}>关闭</button></header>
      <div className="artpad-list-heading">
        <h3>{picking ? "互动馆藏" : "我的创作"}</h3>
        <button type="button" className="artpad-paper-entry" onPointerEnter={() => prepareArtpad("starry")} onFocus={() => prepareArtpad("starry")} onClick={() =>
          setChosen({work:"starry",paper:true,startSampling:true})}>白纸创作</button>
        <button type="button" aria-expanded={picking} onClick={() => setPicking(!picking)}>
          {picking ? "返回我的创作" : `挑一幅画 · ${workIds.length} 件`}
        </button>
      </div>
      {picking && open ? <div className="artpad-shelf">
        {workIds.map(key => {
          const art = works[key];
          return <button type="button" key={key} data-piece={key} onFocus={prepareBrushes} onPointerEnter={prepareBrushes} onClick={() => setChosen({work:key})}>
            {/* A direct painting link opens over this shelf. Do not fetch eleven hidden scans. */}
            {!chosen && <img loading="lazy" alt="" src={artUrl(key)} />}
            <strong>{art.title}</strong><small>{art.brushes.join(" · ")}</small>
          </button>;
        })}
      </div> : null}
      <div hidden={picking}>
      <section className="artpad-collection">
        {drawingError ? <p role="status">无法读取或更新本机创作。</p> : !creations.length
          ? <p>挑一幅喜欢的画，或在观展途中遇见它。保存后可以在这里继续画。</p>
          : <p>创作只保存在这个浏览器里。下载 PNG 可以带走一份。</p>}
        {open && creations.length > 0 && <div className="memory-gallery-grid">{creations.map(item => <article key={item.id}>
          <button type="button" className="artpad-preview" onClick={() => setEditing(item)}>
            <img src={item.preview} loading="lazy" alt={item.paper ? "白纸创作" : works[item.work].title} />
          </button>
          <time dateTime={new Date(item.savedAt).toISOString()}>{new Date(item.savedAt).toLocaleDateString("zh-CN")}</time>
          <h3>{item.paper ? "白纸创作" : works[item.work].title}</h3>
          <footer>
            <button type="button" onClick={() => setEditing(item)}>继续画</button>
            <button type="button" onClick={() => removeDrawing(item.id)}>{removing === item.id ? "确认移除创作" : "移除创作"}</button>
            {removing === item.id && <button type="button" onClick={() => setRemoving(undefined)}>取消</button>}
          </footer>
        </article>)}</div>}
      </section>
      <h3>观展留念</h3>
      {error ? <p role="status">暂时无法读取或更新本设备的留念。</p> : !memories.length
        ? <p>长廊里还没有留念。</p> : null}
      {!error && !memories.length ? <p className="memory-context">看完一场展，选一幅想留下的画，写给那时的自己。留念只保存在这个浏览器里。</p> : null}
      {origin === currentGallery && <details className="memory-recovery"><summary>找回旧入口的留念</summary>
        <p>选择曾用的入口。在旧长廊确认后，画作、展览原句和笔记会复制到这个浏览器的主站长廊。旧记录保留。</p>
        {previousGalleries.map(site => <button type="button" key={site} onClick={() => recover(site)}>{new URL(site).hostname}</button>)}
      </details>}
      {legacy && <div className="memory-recovery">
        <p>这里是 {new URL(origin).hostname} 的留念。你也可以从<a href={currentGallery + appPath("/memories")}>主站长廊</a>选择找回旧留念。</p>
        {Boolean(memories.length && window.opener) && <button type="button" onClick={send}>复制全部 {memories.length} 条留念和原句到 aitoshuu.art</button>}
      </div>}
      <p role="status">{message}</p>
      <div className="memory-gallery-grid">{open && memories.map(item => <article key={item.id}>
        <img loading="lazy" src={item.image} alt={item.title} />
        <time dateTime={new Date(item.savedAt).toISOString()}>{new Date(item.savedAt).toLocaleDateString("zh-CN")}</time>
        <h3>{item.title}</h3><p>{item.note}</p>
        <footer><a href={item.href}>回到这幅作品</a><button type="button" onClick={() => remove(item.id)}>移除留念</button></footer>
        <button type="button" className="memory-continue" onClick={() => {
          dialog.current?.close(); onDraft(nextVisit(item));
        }}>从这幅画再出发 →</button>
      </article>)}</div>
      </div>
    </dialog>
    {chosen && <ArtpadRoom {...chosen} fromCollection onClose={() => setChosen(undefined)} />}
    {editing && <ArtpadRoom work={editing.work} paper={editing.paper} saved={editing} fromCollection onClose={() => setEditing(undefined)} />}
  </>;
}
