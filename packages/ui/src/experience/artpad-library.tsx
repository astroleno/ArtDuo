"use client";

import { motifs, works, workIds, type Motif, type MotifBank, type Work } from "@artduo/artpad";
import { appPath } from "@artduo/contracts";
import { useEffect, useRef, useState } from "react";
import { useOverlayHistory } from "./use-overlay-history";

export const artUrl = (work: Work) => appPath("/artpad/" + works[work].file);

const details: Record<Work, [string,string,string,string]> = {
  starry: ["弯月", "金星", "旋涡", "星晕"],
  lilies: ["粉莲", "碧波", "花苞", "浮叶"],
  wave: ["浪尖", "富士山", "深蓝", "白沫"],
  grid: ["红白", "蓝角", "黄角", "竖线"],
  bamboo: ["叶尖", "竹节", "新枝", "斜枝"],
  willow: ["白鹭", "垂柳", "飞羽", "树干"],
  mist: ["松林", "远山", "烟树", "山坡"],
  jatte: ["阳伞", "白帆", "紫伞", "小狗"],
  petals: ["红花", "蓝蝶", "粉花", "金蝶"],
  geese: ["秋月", "飞雁", "屋檐", "山线"],
  wheat: ["云团", "柏树", "麦田", "绿荫"],
  etch: ["星芒", "球体", "方阵", "棱面"],
};

export type LibraryPage = "sources" | "canvas";
export type Borrow = "brush" | "capture" | "bank" | number;

function Preview({ work, patch: [x,y,r] }: { work: Work; patch: Motif }) {
  return <i><img alt="" src={artUrl(work)} style={{width:50/r+"%",transform:`translate(${-x*100}%,${-y*100}%)`}} /></i>;
}

export function ArtpadLibrary({ initial, base, current, bank, slot, dirty, close, borrow, change }: {
  initial: LibraryPage;
  base: Work | "paper";
  current: Work;
  bank: MotifBank;
  slot: number;
  dirty: boolean;
  close: () => void;
  borrow: (work: Work, choice: Borrow, target: number, signal: AbortSignal) => Promise<void>;
  change: (base: Work | "paper") => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(initial);
  const [selected, setSelected] = useState(current);
  const [target, setTarget] = useState(slot);
  const pending = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const canvas = page === "canvas";
  const blocked = canvas && dirty;
  const art = works[selected];
  useOverlayHistory(true,close);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => { pending.current?.abort(); el.close(); };
  }, []);

  async function choose(choice: Borrow) {
    setFailed(false);
    setLoading(true);
    const request = pending.current = new AbortController();
    try { await borrow(selected, choice, target, request.signal); }
    catch { if (!request.signal.aborted) { setFailed(true); setLoading(false); } }
  }

  return <dialog className="artpad-library" ref={dialog} aria-label="画作与采样"
    onKeyDown={e => e.stopPropagation()}
    onCancel={e => { e.stopPropagation(); e.preventDefault(); close(); }}>
    <header>
      <button type="button" aria-pressed={!canvas} disabled={loading} onClick={() => setPage("sources")}>跨画采样</button>
      <button type="button" aria-pressed={canvas} disabled={loading} onClick={() => setPage("canvas")}>换画布</button>
      <button type="button" onClick={close}>关闭</button>
    </header>
    <div className="artpad-library-body">
      {canvas ? <p>{blocked ? "请先保存当前创作，再带着画具换一张画布。" :
        "带上现在的采样和画笔，另起一幅画。"}</p> :
        <div className="artpad-slots" role="group" aria-label="采样位置">
          <span>采样到</span>
          {bank.map((patch,i) => <button type="button" key={i} disabled={loading}
            aria-pressed={target === i} aria-label={"放入第 "+(i+1)+" 枚"} onClick={() => setTarget(i)}>
            {i+1}<Preview work={patch[3] ?? current} patch={patch} />
          </button>)}
        </div>}
      {canvas && <button className="artpad-new-sheet" type="button" disabled={blocked || base === "paper"}
        onClick={() => change("paper")}><i />白纸创作 <small>1600 × 1200</small></button>}
      <div className="artpad-library-works">
        {workIds.map(id => <button type="button" key={id} data-source={id} disabled={loading || blocked}
          aria-pressed={id === (canvas ? base : selected)} title={works[id].title}
          onClick={() => {
            if (canvas) { if (id === base) close(); else change(id); }
            else { setSelected(id); setFailed(false); }
          }}>
          <img src={artUrl(id)} alt="" /><span>{works[id].title}</span>
        </button>)}
      </div>
    </div>
    {!canvas && <footer>
      <div className="artpad-library-title" role="status">
        {failed ? "这幅画暂时未能载入，请重试或换一幅。" : loading ? "正在取样…" :
          <><strong>{art.title}</strong><small>{art.artist}</small></>}
      </div>
      <div className="artpad-details">
        {motifs[selected].map((patch, i) => <button type="button" key={selected+i}
          disabled={loading} onClick={() => choose(i)} aria-label={"采样"+details[selected][i]}>
          <Preview work={selected} patch={patch} />
          {details[selected][i]}
        </button>)}
      </div>
      <div className="artpad-library-actions">
        <button type="button" disabled={loading} onClick={() => choose("capture")}>自由取样</button>
        <button type="button" disabled={loading} onClick={() => choose("bank")}>整组采样</button>
        <button type="button" disabled={loading} onClick={() => choose("brush")}>借用画笔</button>
      </div>
    </footer>}
  </dialog>;
}
