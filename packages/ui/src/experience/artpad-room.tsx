"use client";

import { createPainter, startingPigment, works, type Point, type Stroke, type Work } from "@artduo/artpad";
import { appPath } from "@artduo/contracts";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { rememberWork, saveCreation, type Creation } from "./artpad-collection";
import { useOverlayHistory } from "./use-overlay-history";

const paths = {
  back: "M15 5l-7 7 7 7", download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  undo: "M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2", redo: "M15 5l6 6-6 6m6-6H10a6 6 0 0 0-6 6v2",
  pick: "M14 6l3-3a2.8 2.8 0 0 1 4 4l-3 3m-6-6 8 8m-5-5L4 18l-1 4 4-1 11-11",
  sample: "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  reset: "M3 5v6h6M3 11a9 9 0 1 1 2 7",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6"
    strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

type Painter = ReturnType<typeof createPainter>;
type Pen = { id: number; stroke: Stroke; brush: NonNullable<ReturnType<Painter["start"]>>; time:number };
function point(e: PointerEvent<HTMLCanvasElement>): Point {
  const rect = e.currentTarget.getBoundingClientRect();
  const unit = (n: number) => Math.round(Math.max(0,Math.min(1,n))*10000)/10000;
  return [unit((e.clientX-rect.left)/rect.width),unit((e.clientY-rect.top)/rect.height)];
}

export function ArtpadRoom({ work, saved, onward, onClose, fromCollection }: {
  work: Work; fromCollection?: boolean; saved?: Creation; onward?: string; onClose: (advance: boolean) => void;
}) {
  const art = works[work];
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pen = useRef<Pen | null>(null);
  const [painter, setPainter] = useState<Painter>();
  useEffect(() => () => painter?.cancel(), [painter]);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState(0);
  const [size, setSize] = useState(43);
  const [color, setColor] = useState("");
  const [picking, setPicking] = useState<"color" | "texture">();
  const [sample, setSample] = useState<Point>();
  const [history, setHistory] = useState<Stroke[][]>(() => [saved?.strokes ?? []]);
  const [cursor, setCursor] = useState(0);
  const strokes = history[cursor]!;
  const [lastSave, setLastSave] = useState(strokes);
  const [id, setId] = useState(saved?.id);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [compare, setCompare] = useState(false);
  const [leave, setLeave] = useState<boolean>();
  const [drawing, setDrawing] = useState(false);
  const dirty = lastSave !== strokes && Boolean(lastSave.length || strokes.length);
  const canSave = dirty && strokes.length > 0 && !busy && !drawing;
  const dismiss = (advance: boolean) => {
    if (busy || pen.current) return;
    if (dirty) setLeave(advance);
    else onClose(advance);
  };
  useOverlayHistory(leave === undefined, () => { if (leave === undefined) dismiss(false); });
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    rememberWork(work);
    return () => el.close();
  }, [work]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) { e.preventDefault(); e.returnValue = true; }
    window.addEventListener("beforeunload",warn);
    return () => window.removeEventListener("beforeunload",warn);
  }, [dirty]);

  function commit(next: Stroke[]) {
    const stack = history.slice(Math.max(0, cursor-79), cursor+1);
    setHistory([...stack,next]); setCursor(stack.length); setNotice(""); setCompare(false);
  }
  function travel(delta: number) {
    const next = history[cursor+delta];
    if (!next || pen.current || busy) return;
    painter?.replay(next);
    setCursor(cursor+delta); setNotice(""); setCompare(false);
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (!painter || pen.current || e.button !== 0 || !e.isPrimary || compare || busy) return;
    const p = point(e);
    setNotice("");
    if (picking) {
      if (picking === "color") { setColor(painter.pick(p)); setSample(undefined); }
      else setSample(p);
      setPicking(undefined); return;
    }
    const stroke: Stroke = { version:2, seed:crypto.getRandomValues(new Uint32Array(1))[0], mode, color, size, sample,
      points:[p], dynamics:[[0,e.pressure || .5]] };
    const brush = painter.start(stroke);
    if (!brush) { setNotice(work === "grid" ? "在色块中间轻点，给分割线留一点空间" : "请在装裱内的画面上落笔"); return; }
    e.currentTarget.setPointerCapture(e.pointerId);
    pen.current = { id: e.pointerId, stroke, brush, time:e.timeStamp };
    setDrawing(true);
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const active = pen.current;
    if (!active || active.id !== e.pointerId) return;
    const p = point(e), last = active.stroke.points.at(-1)!;
    if (Math.hypot(p[0]-last[0],p[1]-last[1]) < .001) return;
    active.stroke.dynamics!.push([Math.max(1,Math.round(e.timeStamp-active.time)),e.pointerType==="pen" ? e.pressure : .5]);
    active.time=e.timeStamp;
    active.stroke.points.push(p); active.brush.move(p);
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    const active = pen.current;
    if (!active || active.id !== e.pointerId) return;
    if (e.type === "pointerup") move(e);
    painter?.finish(active.brush);
    pen.current = null; setDrawing(false); commit([...strokes, active.stroke]);
  }
  async function save() {
    if (!canSave) return;
    setBusy(true);
    try {
      painter?.settle();
      const c = canvas.current!, thumb = document.createElement("canvas");
      thumb.width = 420; thumb.height = Math.round(c.height*420/c.width);
      thumb.getContext("2d")!.drawImage(c,0,0,thumb.width,thumb.height);
      const key = id ?? (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : crypto.getRandomValues(new Uint32Array(4)).join("-"));
      await saveCreation({ id: key, work, savedAt: Date.now(), strokes, preview: thumb.toDataURL("image/jpeg",.84) });
      setId(key); setLastSave(strokes); setNotice("已保存到本机的「我的长廊」");
      if (leave !== undefined) onClose(leave);
    } catch { setLeave(undefined); setNotice("本机暂时无法保存，请下载 PNG 保留创作"); }
    finally { setBusy(false); }
  }
  function download() {
    painter?.settle();
    const a = document.createElement("a");
    a.download = "ArtDuo · " + art.title + " · 我的创作.png";
    a.href = canvas.current!.toDataURL("image/png"); a.click();
  }
  const hint = failed ? "画作暂时未能载入，可以返回继续看展" : !painter ? "正在挂画…" :
    compare ? "正在看原画，再点一次眼睛回到创作" : notice ||
    (picking === "color" ? "轻点画面，吸取此处的颜色" : picking === "texture" ? "轻点原画，采集这里的笔触和纹理" :
    sample ? "在画上盖印或拖动，选一种画笔结束采样" : art.hints[mode]);

  return <dialog className="artpad" ref={dialog} aria-label={"互动作品 · "+art.title} data-work={work}
    data-active={drawing || strokes.length > 0} onCancel={e => { e.preventDefault(); if (leave !== undefined) setLeave(undefined); else dismiss(false); }}
    onKeyDown={e => {
      e.stopPropagation();
      if (leave !== undefined) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); travel(e.shiftKey ? 1 : -1); }
      if (onward && e.key === "ArrowRight" && !e.repeat && !(e.target instanceof HTMLInputElement)) dismiss(true);
    }}>
    <div className="artpad-top" inert={leave !== undefined}>
      <button type="button" className="artpad-back" aria-label={saved || fromCollection ? "返回长廊" : "返回展厅"} onClick={() => dismiss(false)}>
        <Icon name="back" /><span>{saved || fromCollection ? "返回长廊" : "返回展厅"}</span>
      </button>
      <div className="artpad-caption"><h2>{art.title}</h2><small>{art.artist} · {art.year}</small></div>
      <div>
        <button type="button" aria-label="下载 PNG" title="下载 PNG" onClick={download} disabled={!painter || drawing}><Icon name="download" /></button>
        <button type="button" className="artpad-save" onClick={save} disabled={!canSave}>{busy ? "保存中" : !dirty && id ? "已保存" : "保存创作"}</button>
      </div>
    </div>
    <div className="artpad-stage" inert={leave !== undefined}>
      <div className="artpad-frame" data-ready={!!painter}>
        <img draggable={false} src={appPath("/artpad/"+art.file)} alt={art.artist+"《"+art.title+"》"}
          onError={() => setFailed(true)} onLoad={e => {
            try {
              const engine = createPainter(canvas.current!, e.currentTarget, work);
              engine.replay(strokes);
              setColor(engine.colors[startingPigment[work]]!); setPainter(engine);
            } catch { setFailed(true); }
          }} />
        <canvas ref={canvas} aria-label={"在《"+art.title+"》上创作"} data-original={compare || picking === "texture"}
          onContextMenu={e => e.preventDefault()} onPointerDown={start} onPointerMove={move}
          onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
      </div>
    </div>
    <div className="artpad-note" inert={leave !== undefined}>
      <span role="status">{!strokes.length && !drawing && !picking && !notice && painter && !sample && <strong>这幅画，可以由你继续。</strong>}{hint}</span>
      {onward && <button type="button" onClick={() => dismiss(true)}>{onward} →</button>}
    </div>
    <fieldset className="artpad-tools" disabled={!painter || busy || drawing || leave !== undefined} aria-label="画具">
      <div className="artpad-actions">
        <button type="button" disabled={!cursor} onClick={() => travel(-1)} title="撤销" aria-label="撤销"><Icon name="undo" /></button>
        <button type="button" disabled={cursor === history.length-1} onClick={() => travel(1)} title="重做" aria-label="重做"><Icon name="redo" /></button>
      </div>
      <div className="artpad-brushes">{art.brushes.map((name,i) => <button type="button" key={name} aria-pressed={!sample && mode === i}
        onClick={() => { setMode(i); setSample(undefined); setPicking(undefined); setNotice(""); setCompare(false); }}>{name}</button>)}</div>
      <div className="artpad-colors">{painter?.colors.map((c,i) => <button key={c+i} type="button" title={c} aria-label={"画中取色 "+(i+1)}
        aria-pressed={!sample && color === c} onClick={() => { setColor(c); setSample(undefined); setPicking(undefined); setNotice(""); setCompare(false); if (work === "grid") setMode(0); }}>
        <i style={{ backgroundColor: c }} /></button>)}</div>
      <div className="artpad-sampling">
        <button type="button" title="吸取颜色" aria-label="吸取颜色" aria-pressed={picking === "color"}
          onClick={() => { setPicking(picking === "color" ? undefined : "color"); setNotice(""); setCompare(false); }}>
          <Icon name="pick" /><span>取色</span>{color && !painter?.colors.includes(color) && <i style={{ backgroundColor: color }} />}</button>
        <button type="button" title="采样原画纹理" aria-label="采样原画纹理" aria-pressed={picking === "texture" || !!sample}
          onClick={() => { setPicking(picking === "texture" || sample ? undefined : "texture"); setSample(undefined); setNotice(""); setCompare(false); }}><Icon name="sample" /><span>采样</span></button>
      </div>
      <div className="artpad-width"><input type="range" min={12} max={86} value={size} aria-label="笔触大小"
        onChange={e => setSize(Number(e.target.value))} /></div>
      <div className="artpad-revert">
        <button type="button" disabled={!strokes.length} aria-pressed={compare} title="对照原画" aria-label="对照原画" onClick={() => { setCompare(!compare); setPicking(undefined); }}><Icon name="eye" /></button>
        <button type="button" disabled={!strokes.length} title="恢复原画" aria-label="恢复原画" onClick={() => { painter?.replay([]); commit([]); }}><Icon name="reset" /></button>
      </div>
    </fieldset>
    {leave !== undefined && <div className="artpad-confirm" role="alertdialog" aria-label="离开创作">
      <div><p>还没有保存这次修改</p>
        {canSave && <button className="artpad-save" type="button" onClick={save}>保存并离开</button>}
        <button type="button" disabled={busy} onClick={() => setLeave(undefined)} autoFocus>继续画</button>
        <button type="button" disabled={busy} onClick={() => onClose(leave)}>放弃修改</button>
      </div>
    </div>}
  </dialog>;
}
