import type { VisualSubject } from "@artduo/contracts";
import type { ExperienceUnit } from "./types";

// Order is significant. Specific subjects come before their broader setting.
const prompts: Partial<Record<VisualSubject, [string, string]>> = {
  waterfall: ["瀑布", "顺着水流往下看，哪一幅让视线落得更快？"],
  moon: ["月亮", "先找到月亮，再看它和画面最亮的地方隔了多远。"],
  boats: ["船只", "以船身为尺，哪一幅把周围的空间衬得更辽阔？"],
  flowers: ["花", "试着只看花的轮廓，哪一幅能让你一眼分出每一朵？"],
  mountain: ["山", "沿着山的轮廓走一遍，哪里起伏最急？"],
  sea: ["海", "从最近的海面望向远处，哪一幅让目光走得更远？"],
  forest: ["树林", "找一找树木之间的空隙，目光能穿过去多远？"],
  stillLife: ["静物", "先不看物件本身，看看它们之间留出的空隙。"],
  portrait: ["肖像", "遮住背景再看，人物和你的距离有变化吗？"],
  water: ["水", "顺着水面移动视线，在哪一幅里更容易停下来？"],
  architecture: ["建筑", "从建筑的边缘出发，哪一条线把你带向画面深处？"],
  interior: ["室内", "比较两处室内的亮部，哪一处更像光线的入口？"],
  people: ["人物", "看看人物占了多大一块画面，哪一幅让你觉得离他们更近？"],
};

type Painting = Pick<ExperienceUnit, "appearance" | "spatialFraming" | "visibleSubjects" | "comparison"> & { artwork: { id: string } };
export function paintingPair(previous: Painting, current: Painting): string | undefined {
  if (previous.artwork.id === current.artwork.id) return;
  const delta = previous.appearance && current.appearance
    ? current.appearance.meanLightness - previous.appearance.meanLightness : 0;
  const light = Math.abs(delta) >= .14 ? (delta > 0 ? "这一幅整体更亮" : "这一幅整体更暗") : "";
  for (const key of Object.keys(prompts) as VisualSubject[]) {
    if (!previous.visibleSubjects?.includes(key) || !current.visibleSubjects?.includes(key)) continue;
    const [name, question] = prompts[key]!;
    return "两幅里都有" + name + (light ? "，" + light : "") + "。" + question;
  }
  if (previous.spatialFraming === "enclosed" && current.spatialFraming === "open")
    return "从围合的空间望向开阔的远处。找找这幅画里，视线最远能走到哪里。";
  if (previous.spatialFraming === "open" && current.spatialFraming === "enclosed")
    return "上一幅把视线引向远处，这一幅把空间围了起来。留意目光最先停在哪条边界上。";
  if (light) return "和上一幅相比，" + light + "。分别找出最亮的一小块，看看它们把目光引向哪里。";
}

const focusQuestions: Array<[RegExp, string]> = [
  [/浪|波涛/u, "沿着浪尖的轮廓看，哪一处像是下一刻就要落下？"],
  [/月/u, "先找到月亮，再看看月亮下方，哪里也亮了起来？"],
  [/倒影|湖/u, "看看水面上的明暗交界，哪一幅更容易看出水的起伏？"],
  [/树影/u, "从树影最深的地方出发，找一找它和亮处的分界。"],
  [/树|林/u, "试着从树干之间往里看，哪一幅把你带得更远？"],
  [/桅|帆/u, "先看船身，再看到最高处。哪一幅里，视线倾斜得更多？"],
  [/飞鸟/u, "如果再多看一刻，你觉得鸟会从画面的哪一边飞出去？"],
  [/花瓶/u, "沿着瓶身的轮廓看一圈，哪一只瓶子的曲线更圆？"],
  [/花/u, "看一眼花朵之间的空隙。哪一幅的花更聚拢？"],
  [/衣/u, "沿着布料的亮边往下看，哪一处转折最急？"],
  [/静物/u, "哪两件东西挨得最近？留意它们相接处的阴影。"],
  [/桥/u, "沿着桥走到另一头，哪一幅把你带到更深的地方？"],
  [/窗/u, "从窗边移向人物，哪一处明暗变化最明显？"],
  [/牛群/u, "先找离你最近的一头牛，再看看其余的牛聚在什么地方。"],
  [/风车/u, "从画面的边缘往里看，哪一幅里的风车更难找到？"],
  [/读书|阅读|看书/u, "目光从书页移向脸庞，途中经过了哪些亮处？"],
  [/街|小路|小径/u, "让视线沿路走一遍，它在哪里转弯，又在哪里消失？"],
  [/跳舞|起舞|舞蹈|舞者/u, "看一看身体的重心。下一步会往哪边迈？"],
  [/雨/u, "先找雨留下的痕迹，哪一处让你觉得雨声更近？"],
];

/** Offer a way to look, not a claim about the visitor's mood. Use the
 * actual bookends, never an absent stop or words copied from a free prompt. */
export function paintingInvitation(units: readonly Painting[]): string | undefined {
  const first = units[0]?.comparison?.focus, last = units.at(-1)?.comparison?.focus;
  if (!first?.detail || !last?.detail) return;
  const from = first.label, to = last.label;
  if (units.length === 1) return "先在画里找到「" + from + "」。从这里看出去，什么最先吸引了你？";
  if (from === to) {
    if (!units.every(unit => unit.comparison?.focus?.label === from)) return;
    const look = focusQuestions.find(([pattern]) => pattern.test(from))?.[1];
    return "这几幅画里都有" + from + "。" + (look ?? "每换一幅画，看看它和你的距离有没有改变。");
  }
  const across = from + to;
  if (/室内|房间|屋内/u.test(across) && /月/u.test(across)) {
    return "从" + from + "到" + to + "，先找光从哪里来，再看最亮的地方离你有多远。";
  }
  if (/浪|波涛/u.test(across) && /月/u.test(across)) {
    return /月/u.test(to) ? "先在" + from + "里找最亮的一笔。看到" + to + "时，你的目光还会跟着亮处走吗？"
      : "先看" + from + "落在哪里。等" + to + "出现，再看看最亮的一笔往哪儿去。";
  }
  const link = /浪|波涛/u.test(across) && /湖|影/u.test(across)
    ? "顺着水面上一条亮线走，看看它在哪里断开，又在哪里连起来。"
    : /树|林/u.test(across) && /浪|波涛|街/u.test(across)
      ? "留意那些并排的线条。你的视线在哪一幅里换了方向？"
      : /读书|阅读|看书/u.test(across) && /舞/u.test(across)
        ? "先看手停在哪里，再看肩膀和手之间的距离。"
        : /室内|房间|屋内/u.test(across) && /山/u.test(across)
          ? "找一找画里最远的地方。你的目光能走出多远？"
          : /雪/u.test(across) && /花/u.test(across)
            ? "先记住一小块颜色，看看它在下一幅里还找不找得到。"
            : "记住最先抓住你目光的地方。走到最后，你还会先看那里吗？";
  return "从" + from + "到" + to + "，" + link;
}

/** Pair the two works actually on view, including a visitor's reordered route. */
export function paintingComparison(previous: Painting, current: Painting) {
  if (previous.artwork.id === current.artwork.id) return;
  const a = previous.comparison, b = current.comparison;
  const common = (Object.keys(prompts) as VisualSubject[]).find(key =>
    previous.visibleSubjects?.includes(key) && current.visibleSubjects?.includes(key)
    && a?.details[key] && b?.details[key]);
  const left = a?.focus?.detail ?? (common && a?.details[common]) ?? a?.firstLook;
  const right = b?.focus?.detail ?? (common && b?.details[common]) ?? b?.firstLook;
  let question = paintingPair(previous, current);
  if (a?.focus && b?.focus) {
    const from = a.focus.label, to = b.focus.label;
    if (from !== to) {
      const across = from + to;
      const look = /浪/u.test(across) && /月/u.test(across)
        ? "沿着两幅画中最亮的地方看，哪一处在动，哪一处停住了？"
        : /室内|房间|屋内/u.test(across) && /月/u.test(across)
          ? "分别找到光的来处，哪一幅能让你沿着光看得更远？"
          : /室内|屋内|房间/u.test(across) && /山/u.test(across)
            ? "哪一幅让你先看到近处，哪一幅让你一眼望到远处？"
            : common ? prompts[common]![1] : "目光最先停下的地方，在画面里换了位置吗？";
      question = "从" + from + "到" + to + "，" + look;
    } else {
      question = focusQuestions.find(([pattern]) => pattern.test(from))?.[1] ?? question;
      if (/浪|波涛/u.test(from)) {
        const crest = /浪[^无未不没，。]{0,10}卷起|卷起[^无未不没，。]{0,5}浪/u;
        const rows = /(?:多层|层层|几层)[^无未不没，。]{0,6}浪/u;
        if (crest.test(a.focus.detail) && rows.test(b.focus.detail))
          question = "上一幅浪头卷起，这一幅浪花分成几层。你的目光往哪儿走？";
        else if (rows.test(a.focus.detail) && crest.test(b.focus.detail))
          question = "上一幅浪花分成几层，这一幅浪头卷起。哪一道线让你的目光转了弯？";
      }
    }
  }
  return {
    ...(left && right && left !== right && { left, right }),
    question: question ?? "把目光从一幅移向另一幅。什么地方让你多看了一会儿？",
  };
}
