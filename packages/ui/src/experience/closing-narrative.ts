import type { ExhibitionSnapshot, ExperienceUnit } from "./types";
import type { ViewingSession } from "./viewing-session";

const MINIMUM_VIEWING_MS = 3000;
const DETAILS = [
  { labels: ["花朵", "花瓶", "绿叶", "树干", "芦苇", "柳枝", "麦穗"], line: (detail: string) => "从这幅到末幅，" + detail + "再次入画。" },
  { labels: ["窗框", "拱门", "屋顶", "石桥", "木门", "柱廊", "楼梯"], line: (detail: string) => detail + "贯穿两幅画，可以回看它在各自画中的位置。" },
  { labels: ["帆船", "倒影", "小舟", "马车", "条纹", "衣褶", "果篮", "烛光"], line: (detail: string) => "这幅的" + detail + "，在末幅中也有呼应。" },
] as const;
const CONTRAST = {
  tension: ["舒缓", "紧凑"], arousal: ["安静", "活跃"], valence: ["低沉", "明朗"],
  wonder: ["平实", "富于惊奇"], intimacy: ["疏朗", "亲近"],
} as const;

function observation(unit: ExperienceUnit | undefined) {
  const text = unit?.closingObservation?.text.trim();
  if (!text || Array.from(text).length > 36 || !/^[^。！？]+。$/u.test(text)
    || /未见|未画|无明显|没有|看不|可能|疑似|难以|无法|似乎|不(?:是|属|能|可|应|要|像|存在|足|清|见|辨|似|确定)|并非/u.test(text)) return undefined;
  return text;
}

// The last work can be reached by a jump. Only refer back to another
// painting once both visits and a usable earlier preview are established.
function observedFocus(unit: ExperienceUnit | undefined) {
  const focus = unit?.comparison?.focus;
  return focus && observation(unit) === focus.detail + "。" ? focus : undefined;
}

function finalLook(unit: ExperienceUnit | undefined) {
  const focus = observedFocus(unit);
  if (!focus) return;
  const { label, detail } = focus;
  const pause = /月|夕阳|日落|落日/u.test(label) ? "移开目光，画里哪一处还亮着？"
    : /浪|波涛|瀑布|飞瀑/u.test(label) ? "合上眼，水还在往哪个方向走？"
    : /树|山|林|桥|路|街/u.test(label) ? "如果再往前走一步，你会走到哪里？"
    : /读书|阅读|跳舞|起舞|舞蹈/u.test(label) ? "再过一刻，画里的人会做什么？"
    : "移开目光，哪个细节还留在眼前？";
  return { text: detail + "。" + pause, source: "fallback" as const };
}

function pairText(snapshot: ExhibitionSnapshot, earlier: ExperienceUnit | undefined, last: ExperienceUnit | undefined) {
  const before = observation(earlier), after = observation(last);
  if (!before || !after) return undefined;
  const from = observedFocus(earlier)?.label, to = observedFocus(last)?.label;
  if (from && to && from !== to) {
    const both = from + to;
    const pause = /浪|波涛/u.test(both) && /月/u.test(both) ? "哪一处亮色在记忆里留得更久？"
      : /室内|房间|屋内/u.test(both) && /月/u.test(both) ? "哪一幅的光更像是从远处照来的？"
      : /室内|屋内|房间/u.test(both) && /山/u.test(both) ? "哪一幅让你看得更远？"
      : /读书|阅读|看书/u.test(both) && /舞/u.test(both) ? "还记得两幅画里，手分别停在哪里吗？"
      : "再看这两幅画，你会先回到哪一个细节？";
    return { text: "从" + from + "到" + to + "，" + pause };
  }
  for (const group of DETAILS) {
    const shared = group.labels.find(detail => before.includes(detail) && after.includes(detail));
    if (shared) return { text: group.line(shared), shared };
  }
  const start = snapshot.stages[0], end = snapshot.stages.at(-1);
  if (!start || !end || start.id === end.id || earlier?.stageId !== start.id || last?.stageId !== end.id) return undefined;
  const axes = Object.keys(CONTRAST) as Array<keyof typeof CONTRAST>;
  const axis = axes.reduce((strongest, name) => Math.abs(end[name] - start[name]) > Math.abs(end[strongest] - start[strongest]) ? name : strongest);
  const change = end[axis] - start[axis];
  if (!Number.isFinite(change) || Math.abs(change) + Number.EPSILON < .25) return undefined;
  const [low, high] = CONTRAST[axis];
  return { text: "这组画从" + (change > 0 ? low : high) + "的开场，走到" + (change > 0 ? high : low) + "的末段。" };
}

export function viewedForLookback(session: ViewingSession, id: string) {
  return session.observations.some(item => item.artworkId === id && item.viewingMs >= MINIMUM_VIEWING_MS);
}

export function selectClosingLookback(snapshot: ExhibitionSnapshot, session: ViewingSession, lastId: string, hasPreview = (_id: string) => true): ViewingSession["closingLookback"] {
  if (snapshot.exhibitionId !== session.exhibitionId || session.order.length < 2
    || session.order.at(-1) !== lastId || !viewedForLookback(session, lastId)) return undefined;
  const last = snapshot.units.find(unit => unit.artwork.id === lastId);
  const candidates = session.order.slice(0, -1).flatMap(id => {
    if (!viewedForLookback(session, id) || !hasPreview(id)) return [];
    const pair = pairText(snapshot, snapshot.units.find(unit => unit.artwork.id === id), last);
    return pair ? [{ id, shared: pair.shared }] : [];
  });
  const earlier = candidates.find(candidate => candidate.shared) ?? candidates[0];
  return earlier ? { earlierId: earlier.id, lastId, order: [...session.order] } : undefined;
}

export function restoreClosingLookback(snapshot: ExhibitionSnapshot, session: ViewingSession, last: ExperienceUnit | undefined) {
  const saved = session.closingLookback;
  if (snapshot.exhibitionId !== session.exhibitionId || !saved || !last || saved.lastId !== last.artwork.id
    || session.order.at(-1) !== saved.lastId || !Array.isArray(saved.order)
    || saved.order.length !== session.order.length || saved.order.some((id, index) => id !== session.order[index])
    || !session.order.slice(0, -1).includes(saved.earlierId)
    || !viewedForLookback(session, saved.earlierId) || !viewedForLookback(session, saved.lastId)) return undefined;
  const pair = pairText(snapshot, snapshot.units.find(unit => unit.artwork.id === saved.earlierId), last);
  return pair ? { earlierId: saved.earlierId, block: { text: pair.text, source: "grounded" as const } } : undefined;
}

export function closingLookbackForExit(snapshot: ExhibitionSnapshot, session: ViewingSession, lastId: string, ready: boolean, hasPreview = (_id: string) => true) {
  const last = snapshot.units.find(unit => unit.artwork.id === lastId);
  const existing = restoreClosingLookback(snapshot, session, last);
  if (existing && hasPreview(existing.earlierId)) return session.closingLookback;
  return ready ? selectClosingLookback(snapshot, session, lastId, hasPreview) : undefined;
}

export function resolveClosingNarrative(base: ExhibitionSnapshot, lastUnit: ExperienceUnit | undefined,
  lookback?: ReturnType<typeof restoreClosingLookback>, session?: ViewingSession): {
  block: ExhibitionSnapshot["closing"];
  pending: boolean;
} {
  if (lookback) return { block: lookback.block, pending: false };
  // A cached or streamed closing can cite several works. A direct link to
  // the last one provides no evidence that the visitor saw the others.
  const citesUnseen = base.closing.evidenceIds?.some(id => id !== lastUnit?.artwork.id
    && (!session || session.exhibitionId !== base.exhibitionId || !session.order.includes(id) || !viewedForLookback(session, id)));
  if (!citesUnseen && base.units.at(-1)?.artwork.id === lastUnit?.artwork.id) {
    const pause = base.closing.source === "fallback" && finalLook(lastUnit);
    if (pause) return { block: pause, pending: false };
    return { block: base.closing, pending: Boolean(base.narrativePending) };
  }
  const observation = finalLook(lastUnit) ?? lastUnit?.closingObservation;
  if (observation?.text.trim()) return { block: observation, pending: false };
  const title = lastUnit?.artwork.metadata.title.trim();
  return { block: { text: title ? `这次看到《${title}》。` : "这次观展到这里。", source: "fallback" }, pending: false };
}
