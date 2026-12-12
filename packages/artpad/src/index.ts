export const works = {
  starry: {
    file: "starry.jpg", title: "星月夜", artist: "文森特·梵高", year: "1889", palette: ["182952", "3d70ae", "91bcd1", "f5c235", "f0e7b5"],
    brushes: ["旋涡", "星光", "流风"], hints: ["轻点添一圈旋涡，拖动画出星云", "点亮一颗星，或拖出一串星光", "顺着夜空的方向，拖出一缕风"],
    mood: /星|夜|梦|想象|孤独|宇宙|night|dream/i, artwork: "",
  },
  lilies: {
    file: "lilies.webp", title: "睡莲", artist: "克劳德·莫奈", year: "1906", palette: ["385a59", "9ba987", "97b2ce", "ecc3b9", "f5e4b4"],
    brushes: ["水波", "晕染", "花瓣"], hints: ["轻点漾开水波，沿水面慢慢拖动", "拖动，让色彩在水中晕开", "轻点，让一朵睡莲浮出水面"],
    mood: /安静|平静|放松|柔|花|水面|温暖|休息|quiet|calm/i, artwork: "artic-16568",
  },
  wave: {
    file: "wave.webp", title: "神奈川冲浪里", artist: "葛饰北斋", year: "约 1830–1832", palette: ["183353", "345c88", "91b0bb", "ede2c8", "b79a74"],
    brushes: ["浪花", "飞沫", "潮汐"], hints: ["顺着浪尖划过，让浪花分叉生长", "沿着浪花洒下细小的水珠", "拖动画出层层相叠的潮线"],
    mood: /海|浪|力量|汹涌|激动|动荡|自由|sea|storm/i, artwork: "met-45434",
  },
  grid: {
    file: "grid.jpg", title: "红、蓝、黄构图 II", artist: "皮特·蒙德里安", year: "1930", palette: ["bf271b", "184784", "f7cd40", "f3ecdc", "1b1b1b"],
    brushes: ["填色", "横分", "竖分"], hints: ["选一个颜色，轻点任意色块", "轻点色块，添一条横线", "轻点色块，添一条竖线"],
    mood: /简洁|抽象|几何|秩序|理性|现代|节奏|abstract|order/i, artwork: "",
  },
} as const;
export type Work = keyof typeof works;
export const workIds = Object.keys(works) as Work[];
export function isWork(id: unknown): id is Work {
  return typeof id === "string" && Object.hasOwn(works, id);
}

export type Encounter = { work: Work; after: number };

// Seeded draws keep an exhibition repeatable even when storage is disabled.
export function planEncounter(id: string, query: string, ids: string[], energy: number, recent: Work[] = []): Encounter | undefined {
  if (!ids.length) return;
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const draw = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const start = Math.max(1, Math.ceil(ids.length * .46));
  const end = Math.max(start, Math.min(ids.length - 1, Math.ceil(ids.length * .78)));
  const after = start + Math.floor(draw() * (end - start + 1));
  const candidates = workIds.filter(key => !works[key].artwork || !ids.includes(works[key].artwork));
  const fresh = candidates.filter(key => !recent.slice(-2).includes(key));
  const pool = fresh.length ? fresh : candidates.filter(key => key !== recent.at(-1));
  const weights = pool.map(key => 1 + (works[key].mood.test(query) ? 4 : 0)
    + (key === "lilies" ? 1 - energy : key === "wave" ? energy : .5));
  let ticket = draw() * weights.reduce((a, b) => a + b, 0);
  return { after, work: pool.find((_, i) => (ticket -= weights[i]!) <= 0) ?? pool[0]! };
}

export type Point = [number, number];
export type Stroke = { mode: number; color: string; size: number; sample?: Point; points: Point[] };
export type Cell = [number, number, number, number];

// Painted edges in the 1280 × 1298 scan, in proportions of the image.
export function initialCells(): Cell[] {
  return [[.023,.021,.228,.305],[.023,.363,.228,.71],[.258,.021,.982,.71],
    [.023,.736,.228,.977],[.258,.736,.876,.977],[.906,.736,.982,.833],[.906,.876,.982,.977]];
}
export function divide(cells: Cell[], [x,y]: Point, mode: number, gap: number) {
  const i = cells.findIndex(([l,t,r,b]) => x >= l && x <= r && y >= t && y <= b);
  if (i < 0) return;
  const cell = cells[i]!;
  if (!mode) return cell;
  const axis = mode === 1 ? 1 : 0;
  const cut = axis ? y : x;
  if (cut - cell[axis]! < gap + .014 || cell[axis + 2]! - cut < gap + .014) return;
  const a: Cell = [...cell], b: Cell = [...cell];
  a[axis + 2] = cut - gap;
  b[axis] = cut + gap;
  cells.splice(i, 1, a, b);
  const stripe: Cell = [...cell];
  stripe[axis] = cut - gap;
  stripe[axis + 2] = cut + gap;
  return stripe;
}
export { createPainter } from "./paint";
