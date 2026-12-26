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

type Painting = Pick<ExperienceUnit, "appearance" | "spatialFraming" | "visibleSubjects"> & { artwork: { id: string } };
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
