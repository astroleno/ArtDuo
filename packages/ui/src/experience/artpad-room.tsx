"use client";

import {
  createPainter, motifs, resumeHistory, sequence, startingPigment, undoLimit, works,
  type Motif, type MotifBank, type Point, type Stroke, type Work,
} from "@artduo/artpad";
import { appPath } from "@artduo/contracts";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { rememberWork, saveCreation, type Creation } from "./artpad-collection";
import { useOverlayHistory } from "./use-overlay-history";

const paths = {
  back: "M15 5l-7 7 7 7", download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  undo: "M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2", redo: "M15 5l6 6-6 6m6-6H10a6 6 0 0 0-6 6v2",
  pick: "M14 6l3-3a2.8 2.8 0 0 1 4 4l-3 3m-6-6 8 8m-5-5L4 18l-1 4 4-1 11-11",
  sample: "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  brush: "M10 14 20 3q2-1 1 2L13 17M10 14c-5-1-3 6-8 7 6 1 12 0 11-4Z",
  originals: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  reset: "M3 5v6h6M3 11a9 9 0 1 1 2 7",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6"
    strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

type Painter = ReturnType<typeof createPainter>;
type Pen = { id: number; stroke: Stroke; brush: NonNullable<ReturnType<Painter["start"]>>; time:number };
function point(e: { clientX:number; clientY:number }, rect: DOMRect): Point {
  const unit = (n: number) => Math.round(Math.max(0,Math.min(1,n))*10000)/10000;
  return [unit((e.clientX-rect.left)/rect.width),unit((e.clientY-rect.top)/rect.height)];
}

function swatch(url: string, [x,y,r]: Motif, aspect: number) {
  return {
    backgroundImage: `url("${url}")`,
    backgroundSize: `${50/r}% auto`,
    backgroundPosition: `${(x-r)*100/(1-2*r)}% ${(y-r*aspect)*100/(1-2*r*aspect)}%`,
  };
}

export function ArtpadRoom({ work, saved, onward, onClose, fromCollection, startSampling }: {
  work: Work; fromCollection?: boolean; saved?: Creation; onward?: string; startSampling?: boolean; onClose: (advance: boolean) => void;
}) {
  const art = works[work];
  const url = appPath("/artpad/"+art.file);
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pen = useRef<Pen | null>(null);
  const samplingPointer = useRef<number | null>(null);
  const lens = useRef<HTMLDivElement>(null);
  const [painter, setPainter] = useState<Painter>();
  useEffect(() => () => painter?.cancel(), [painter]);
  const [failed, setFailed] = useState(false);
  const tools = saved?.tools;
  const previous = saved?.strokes.at(-1);
  const [mode, setMode] = useState(tools?.mode ?? previous?.mode ?? 0);
  const [size, setSize] = useState(tools?.size ?? previous?.size ?? 43);
  const [color, setColor] = useState(tools?.color ?? previous?.color ?? "");
  const [picking, setPicking] = useState<"color" | "texture">();
  const [bank, setBank] = useState<MotifBank>(tools?.bank ?? motifs[work]);
  const [slot, setSlot] = useState(tools?.slot ?? 0);
  const [print, setPrint] = useState<"single" | "cycle" | undefined>(tools?.print ?? (startSampling ? "single" : undefined));
  const [history, setHistory] = useState(() => resumeHistory(saved?.strokes ?? []));
  const [cursor, setCursor] = useState(history.length-1);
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
    if (busy || drawing) return;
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
  // Undo, redo and save can disable the focused button, leaving focus on the
  // document body. Keep the drawing shortcuts in the open modal in that case.
  useEffect(() => {
    if (!drawing && leave === undefined && document.activeElement === document.body) {
      dialog.current?.focus({preventScroll:true});
    }
  }, [cursor, drawing, leave, busy, print, lastSave]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) { e.preventDefault(); e.returnValue = true; }
    window.addEventListener("beforeunload",warn);
    return () => window.removeEventListener("beforeunload",warn);
  }, [dirty]);

  function commit(next: Stroke[]) {
    const stack = history.slice(Math.max(0, cursor+1-undoLimit), cursor+1);
    setHistory([...stack,next]); setCursor(stack.length); setNotice(""); setCompare(false);
  }
  function travel(delta: number) {
    const next = history[cursor+delta];
    if (!next || drawing || busy) return;
    painter?.replay(next);
    setCursor(cursor+delta); setNotice(""); setCompare(false); setPicking(undefined);
  }
  function selectTool(tool?: "single" | "cycle", index = slot) {
    setSlot(index); setPrint(tool); setNotice(""); setPicking(undefined); setCompare(false);
  }
  function preview(e: PointerEvent<HTMLCanvasElement>) {
    if (!lens.current || !painter) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const source = painter.capture(point(e,rect),size);
    const [x,y,r] = source;
    Object.assign(lens.current.style,{left:x*100+"%",top:y*100+"%",width:r*200+"%"});
    const glass = lens.current.querySelector("i")!;
    const center = rect.left + x*rect.width;
    const half = Math.min(innerWidth/2, 58);
    const offset = Math.min(innerWidth-half,Math.max(half,center)) - center;
    Object.assign(glass.style,swatch(url,source,painter.aspect),{marginLeft:offset+"px"});
    lens.current.dataset.below = String(rect.top+y*rect.height < 125 + r*rect.width);
    lens.current.hidden = false;
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (!painter || pen.current || samplingPointer.current !== null || e.button !== 0 || !e.isPrimary || compare || busy) return;
    const p = point(e, e.currentTarget.getBoundingClientRect());
    setNotice("");
    if (picking) {
      if (picking === "color") {
        setColor(painter.pick(p)); setPicking(undefined);
        if (work === "grid") setMode(0);
      } else {
        e.currentTarget.setPointerCapture(e.pointerId);
        samplingPointer.current = e.pointerId;
        setDrawing(true); preview(e);
      }
      return;
    }
    const stroke: Stroke = { version:2, seed:crypto.getRandomValues(new Uint32Array(1))[0], mode, color, size,
      motifs:print && sequence(bank,slot,print==="cycle"),
      points:[p], dynamics:[[0,e.pressure || .5]] };
    const brush = painter.start(stroke);
    if (!brush) { setNotice(work === "grid" ? "在色块中间轻点，给分割线留一点空间" : "请在装裱内的画面上落笔"); return; }
    e.currentTarget.setPointerCapture(e.pointerId);
    pen.current = { id: e.pointerId, stroke, brush, time:e.timeStamp };
    setDrawing(true);
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (samplingPointer.current === e.pointerId) { preview(e); return; }
    const active = pen.current;
    if (!active || active.id !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const samples = e.nativeEvent.getCoalescedEvents?.();
    for (const event of samples?.length ? samples : [e.nativeEvent]) {
      const p = point(event,rect), last = active.stroke.points.at(-1)!;
      if (Math.hypot(p[0]-last[0],p[1]-last[1]) < .001) continue;
      active.stroke.dynamics!.push([Math.max(1,Math.round(event.timeStamp-active.time)),event.pointerType==="pen" ? event.pressure : .5]);
      active.time=event.timeStamp;
      active.stroke.points.push(p); active.brush.move(p);
    }
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    if (samplingPointer.current === e.pointerId) {
      samplingPointer.current = null;
      setDrawing(false);
      if (lens.current) lens.current.hidden = true;
      if (e.type === "pointerup" && painter) {
        const next: MotifBank = [...bank];
        next[slot] = painter.capture(point(e,e.currentTarget.getBoundingClientRect()),size);
        setBank(next); setPicking(undefined);
      }
      return;
    }
    const active = pen.current;
    if (!active || active.id !== e.pointerId) return;
    if (e.type === "pointerup") move(e);
    painter?.finish(active.brush);
    if (print === "cycle") setSlot((slot + (active.brush.impressions?.() ?? 1)) % bank.length);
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
      await saveCreation({ id: key, work, savedAt: Date.now(), strokes, tools:{bank,slot,print,mode,color,size},
        preview: thumb.toDataURL("image/jpeg",.84) });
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
    (picking === "color" ? "轻点画面，吸取此处的颜色" : picking === "texture" ? `按住原画，松手替换第 ${slot+1} 枚，或直接选下方纹理` :
    print === "cycle" ? "拖动或连续轻点，四枚纹理依次落下" :
    print ? "轻点盖印，拖动铺开纹理，滑杆调大小" : art.hints[mode]);

  return <dialog className="artpad" ref={dialog} aria-label={"互动作品 · "+art.title} data-work={work}
    data-active={drawing || strokes.length > 0} onCancel={e => { e.preventDefault(); if (leave !== undefined) setLeave(undefined); else dismiss(false); }}
    onKeyDown={e => {
      e.stopPropagation();
      if (leave !== undefined || drawing || busy) return;
      if (/^[1-4]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && painter) {
        selectTool(print ?? "single",Number(e.key)-1); return;
      }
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
        <img draggable={false} src={url} alt={art.artist+"《"+art.title+"》"}
          onError={() => setFailed(true)} onLoad={e => {
            try {
              const engine = createPainter(canvas.current!, e.currentTarget, work);
              engine.replay(strokes);
              setColor(current => current || engine.colors[startingPigment[work]]!); setPainter(engine);
            } catch { setFailed(true); }
          }} />
        <canvas ref={canvas} aria-label={"在《"+art.title+"》上创作"} data-original={compare || picking === "texture"}
          onContextMenu={e => e.preventDefault()} onPointerDown={start} onPointerMove={move}
          onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
        {picking === "texture" && <div ref={lens} className="artpad-lens" aria-hidden="true" hidden><i /></div>}
      </div>
    </div>
    <div className="artpad-note" inert={leave !== undefined}>
      <span role="status">{!strokes.length && !drawing && !picking && !notice && painter && !print && <strong>这幅画，可以由你继续。</strong>}{hint}</span>
      {onward && <button type="button" onClick={() => dismiss(true)}>{onward} →</button>}
    </div>
    <fieldset className="artpad-tools" disabled={!painter || busy || drawing || leave !== undefined} aria-label="画具">
      <div className="artpad-actions">
        <button type="button" disabled={!cursor} onClick={() => travel(-1)} title="撤销" aria-label="撤销"><Icon name="undo" /></button>
        <button type="button" disabled={cursor === history.length-1} onClick={() => travel(1)} title="重做" aria-label="重做"><Icon name="redo" /></button>
      </div>
      {print ? <>
        <div className="artpad-brushes">
          <button type="button" aria-pressed={!picking && print === "single"} onClick={() => selectTool("single")}>盖印</button>
          <button type="button" aria-pressed={!picking && print === "cycle"} onClick={() => selectTool("cycle")}>轮奏</button>
          <button type="button" aria-pressed={picking === "texture"} onClick={() => {
            selectTool(print); if (!picking) setPicking("texture");
          }}>取样</button>
        </div>
        <div className="artpad-colors artpad-bank" role="group" aria-label="原画采样">
          {bank.map((source,i) => <button key={i} type="button" aria-label={"纹理 "+(i+1)}
            aria-keyshortcuts={String(i+1)} title={"纹理 "+(i+1)+" · 快捷键 "+(i+1)}
            aria-pressed={i === slot} onClick={() => selectTool(print,i)}>
            <i style={painter ? swatch(url,source,painter.aspect) : undefined} />
          </button>)}
        </div>
        <div className="artpad-sampling">
          <button type="button" aria-label="还原四枚采样" title="还原四枚采样"
            onClick={() => { setBank(motifs[work]); selectTool(print,0); setNotice("已还原四枚采样，画面保持不变"); }}>
            <Icon name="originals" /><span>还原</span>
          </button>
          <button type="button" aria-label="返回画笔" title="返回画笔" onClick={() => selectTool()}>
            <Icon name="brush" /><span>画笔</span>
          </button>
        </div>
      </> : <>
        <div className="artpad-brushes">{art.brushes.map((name,i) => <button type="button" key={name} aria-pressed={mode === i}
          onClick={() => { setMode(i); selectTool(); }}>{name}</button>)}</div>
        <div className="artpad-colors">{painter?.colors.map((c,i) => <button key={c+i} type="button" title={c} aria-label={"画中取色 "+(i+1)}
          aria-pressed={color === c} onClick={() => { setColor(c); selectTool(); if (work === "grid") setMode(0); }}>
          <i style={{ backgroundColor: c }} /></button>)}</div>
        <div className="artpad-sampling">
          <button type="button" title="吸取颜色" aria-label="吸取颜色" aria-pressed={picking === "color"}
            onClick={() => { setPicking(picking === "color" ? undefined : "color"); setNotice(""); setCompare(false); }}>
            <Icon name="pick" /><span>取色</span>{color && !painter?.colors.includes(color) && <i style={{ backgroundColor: color }} />}</button>
          <button type="button" title="采样原画纹理" aria-label="采样原画纹理"
            onClick={() => { selectTool("single"); setPicking("texture"); }}><Icon name="sample" /><span>采样</span></button>
        </div>
      </>}
      <div className="artpad-width"><input type="range" min={12} max={86} value={size} aria-label="笔触大小"
        onChange={e => setSize(Number(e.target.value))} /></div>
      <div className="artpad-revert">
        <button type="button" disabled={!strokes.length} aria-pressed={compare} title="对照原画" aria-label="对照原画" onClick={() => { setCompare(!compare); setPicking(undefined); }}><Icon name="eye" /></button>
        <button type="button" disabled={!strokes.length} title="恢复原画" aria-label="恢复原画" onClick={() => { painter?.replay([]); setPicking(undefined); commit([]); }}><Icon name="reset" /></button>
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
