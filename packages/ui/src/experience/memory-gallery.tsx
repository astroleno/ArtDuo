"use client";

import { useEffect, useRef, useState } from "react";
import { readArtworkMemories, removeArtworkMemory, type ArtworkMemory } from "./artwork-memories";

export function MemoryGallery({ disabled }: { disabled: boolean }) {
  const [memories, setMemories] = useState<ArtworkMemory[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  function refresh() {
    try { setMemories(readArtworkMemories(localStorage)); setError(false); }
    catch { setError(true); }
  }
  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("pageshow", refresh); };
  }, []);
  function remove(id: string) {
    try { removeArtworkMemory(localStorage, id); refresh(); }
    catch { setError(true); }
  }
  if (!memories.length && !open) return null;
  return <><button type="button" disabled={disabled} className="memory-gallery-trigger" aria-haspopup="dialog"
    onClick={() => { setOpen(true); dialog.current?.showModal(); }}>我的长廊</button>
    <dialog ref={dialog} className="artduo-gallery-dialog" aria-label="我的长廊" onClose={() => setOpen(false)}>
      <header><h2>我的长廊</h2><button type="button" onClick={() => dialog.current?.close()}>关闭</button></header>
      {error ? <p role="status">暂时无法读取或更新本设备的留念。</p> : null}
      {!memories.length ? <p>长廊里还没有留念。</p> : null}
      <div className="memory-gallery-grid">{open && memories.map(item => <article key={item.id}>
        <img loading="lazy" src={item.image} alt={item.title} />
        <time dateTime={new Date(item.savedAt).toISOString()}>{new Date(item.savedAt).toLocaleDateString("zh-CN")}</time>
        <h3>{item.title}</h3><p>{item.note}</p>
        <footer><a href={item.href}>回到这幅作品</a><button type="button" onClick={() => remove(item.id)}>移除留念</button></footer>
      </article>)}</div>
    </dialog></>;
}
