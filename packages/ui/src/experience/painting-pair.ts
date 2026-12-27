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
  [/树|林/u, "试着从树干之间往里看，哪一幅把你带得更远？"],
  [/桅|帆/u, "先看船身，再看到最高处。哪一幅里，视线倾斜得更多？"],
  [/飞鸟/u, "如果再多看一刻，你觉得鸟会从画面的哪一边飞出去？"],
  [/花/u, "看一眼花朵之间的空隙。哪一幅的花更聚拢？"],
  [/衣/u, "沿着布料的亮边往下看，哪一处转折最急？"],
  [/静物/u, "哪两件东西挨得最近？留意它们相接处的阴影。"],
  [/桥/u, "沿着桥走到另一头，哪一幅把你带到更深的地方？"],
  [/窗/u, "从窗边移向人物，哪一处明暗变化最明显？"],
];

/** Pair the two works actually on view, including a visitor's reordered route. */
export function paintingComparison(previous: Painting, current: Painting) {
  if (previous.artwork.id === current.artwork.id) return;
  const a = previous.comparison, b = current.comparison;
  const common = (Object.keys(prompts) as VisualSubject[]).find(key =>
    previous.visibleSubjects?.includes(key) && current.visibleSubjects?.includes(key)
    && a?.details[key] && b?.details[key]);
  const left = a?.focus?.detail ?? (common && a?.details[common]) ?? a?.firstLook;
  const right = b?.focus?.detail ?? (common && b?.details[common]) ?? b?.firstLook;
  let question = common ? prompts[common]![1] : paintingPair(previous, current);
  if (a?.focus && b?.focus) {
    const from = a.focus.label, to = b.focus.label;
    if (from !== to) {
      const across = from + to;
      const look = /浪/u.test(across) && /月/u.test(across)
        ? "沿着两幅画中最亮的地方看，哪一处在动，哪一处停住了？"
        : /室内|屋内|房间/u.test(across) && /山/u.test(across)
          ? "哪一幅让你先看到近处，哪一幅让你一眼望到远处？"
          : common ? prompts[common]![1] : "目光最先停下的地方，在画面里换了位置吗？";
      question = "从" + from + "到" + to + "，" + look;
    } else {
      question = focusQuestions.find(([pattern]) => pattern.test(from))?.[1] ?? question;
    }
  }
  return {
    ...(left && right && left !== right && { left, right }),
    question: question ?? "把目光从一幅移向另一幅。什么地方让你多看了一会儿？",
  };
}
