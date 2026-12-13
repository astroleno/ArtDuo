import type { Motif } from "./motifs";
export { bindBank, motifs, sequence, sourceWorks, resumeHistory, undoLimit, type Motif, type MotifBank } from "./motifs";

export const works = {
  willow: {
    file: "willow.webp",
    title: "古柳与鹭",
    artist: "狩野贞信",
    year: "江户时代",
    palette: ["30201a", "594738", "7e6f44", "ad805b", "dcc9ad"],
    brushes: ["垂柳", "枯锋", "白鹭"],
    hints: ["顺势牵出柳枝，松手看柳梢垂落", "慢写积墨，快扫露出飞白", "轻点展翅，拖动画出一行飞鹭"],
    mood: /柳|鹭|河|线条|江南|春风|江边|枝|willow/i,
    artwork: "smithsonian_asian-fsg_F1902.20",
  },
  bamboo: {
    file: "bamboo.webp",
    title: "竹枝图",
    artist: "岸驹",
    year: "19 世纪",
    palette: ["24251d", "4f5237", "7c744b", "ac915d", "ceba93"],
    brushes: ["竹节", "撇叶", "洇墨"],
    hints: ["自下而上提笔，竹节旁会生出细枝", "轻点成簇，快撇出尖叶", "轻点落墨，等它洇入绢里"],
    mood: /竹|墨|东方|清雅|植物|国画|水墨|bamboo|ink/i,
    artwork: "smithsonian_asian-fsg_F1894.30",
  },
  mist: {
    file: "mist.webp",
    title: "山水",
    artist: "传 狩野元信",
    year: "16 世纪",
    palette: ["38312a", "645549", "8e8272", "b5a897", "ded2bc"],
    brushes: ["远山", "松林", "云海"],
    hints: ["横着拖出山脊，墨色向下消散", "轻点栽松，越往远处越小", "拨开云雾，轻扫出留白"],
    mood: /云|山|远|空|淡|安静|朦胧|静谧|mist|mountain/i,
    artwork: "met-45070",
  },
  jatte: {
    file: "jatte.webp",
    title: "大碗岛的星期日下午",
    artist: "乔治·修拉",
    year: "1884–1886",
    palette: ["403959", "65784a", "818bb1", "e8c758", "d78163"],
    brushes: ["点彩", "树影", "日斑"],
    hints: ["慢慢扫过，让对比色在眼前相融", "顺光拖出细碎的树荫", "轻点一束穿过树叶的光"],
    mood: /阳光|公园|午后|周末|颜色|热闹|人群|夏日|park|sunny/i,
    artwork: "artic-27992",
  },
  petals: {
    file: "petals.webp",
    title: "瓶花",
    artist: "奥迪隆·雷东",
    year: "1905",
    palette: ["443638", "6a7951", "9e6780", "c64125", "f5d59a"],
    brushes: ["花藤", "盛放", "蝶翼"],
    hints: ["绕出一段花藤，花苞在收笔处绽开", "轻点开花，慢画叠出花丛", "点落一只蝶，划动留下翅粉"],
    mood: /花|色彩|梦幻|奇妙|喜悦|浪漫|blossom|flower/i,
    artwork: "artic-110982",
  },
  geese: {
    file: "geese.webp",
    title: "石山秋月（草图）",
    artist: "二代歌川广重",
    year: "约 1859",
    palette: ["262321", "635c4e", "908775", "bcae94", "faf2d8"],
    brushes: ["雁阵", "秋月", "屋檐"],
    hints: ["画出飞行方向，群雁沿线排开", "点一轮月，横扫出粼粼月影", "顺山势轻划，铺开一排屋舍"],
    mood: /秋|雁|月|旅|乡|归|素描|飞|草图|moon|autumn/i,
    artwork: "artic-7688",
  },
  wheat: {
    file: "wheat.webp",
    title: "有柏树的麦田",
    artist: "文森特·梵高",
    year: "1889",
    palette: ["24453a", "6e9159", "91b4c5", "e8bd57", "e7ddbb"],
    brushes: ["麦穗", "厚涂", "柏树"],
    hints: ["横扫种下麦穗，越快风越大", "顺着麦浪慢推，叠出有厚度的油彩", "从树根向上拉，提笔收成树尖"],
    mood: /麦|风|田野|柏树|金|丰收|田园|自然|wheat|field/i,
    artwork: "met-436535",
  },
  etch: {
    file: "etch.webp",
    title: "忧郁 I",
    artist: "阿尔布雷希特·丢勒",
    year: "1514",
    palette: ["201911", "514838", "897760", "bcae93", "f5e9ce"],
    brushes: ["排线", "交刻", "星芒"],
    hints: ["顺着轮廓刻出一束细线", "横竖交叠，慢慢加深阴影", "轻点放射出铜版画的光芒"],
    mood: /版画|刻|细节|暗|忧郁|黑白|melancholy|engraving/i,
    artwork: "met-336228",
  },
  starry: {
    file: "starry.jpg",
    title: "星月夜",
    artist: "文森特·梵高",
    year: "1889",
    palette: ["182952", "3d70ae", "91bcd1", "f5c235", "f0e7b5"],
    brushes: ["旋涡", "星光", "流风"],
    hints: ["画出风向，抬笔让夜空卷起旋涡", "点亮一颗星，或拖出一串星光", "从星光旁划过，让风绕着星星流动"],
    mood: /星|夜|梦|想象|孤独|宇宙|night|dream/i,
    artwork: "",
  },
  lilies: {
    file: "lilies.webp",
    title: "睡莲",
    artist: "克劳德·莫奈",
    year: "1906",
    palette: ["385a59", "9ba987", "97b2ce", "ecc3b9", "f5e4b4"],
    brushes: ["水波", "晕染", "花瓣"],
    hints: ["轻点漾开水波，沿水面慢慢拖动", "轻扫水面，拾起倒影的色彩", "轻点，让一朵睡莲浮出水面"],
    mood: /安静|平静|放松|柔|花|水面|温暖|休息|quiet|calm/i,
    artwork: "artic-16568",
  },
  wave: {
    file: "wave.webp",
    title: "神奈川冲浪里",
    artist: "葛饰北斋",
    year: "约 1830–1832",
    palette: ["183353", "345c88", "91b0bb", "ede2c8", "b79a74"],
    brushes: ["浪花", "飞沫", "潮汐"],
    hints: ["画出浪脊，收笔时浪尖会卷起", "沿着浪花洒下细小的水珠", "拖动画出层层相叠的潮线"],
    mood: /海|浪|力量|汹涌|激动|动荡|自由|sea|storm/i,
    artwork: "met-45434",
  },
  grid: {
    file: "grid.jpg",
    title: "红、蓝、黄构图 II",
    artist: "皮特·蒙德里安",
    year: "1930",
    palette: ["bf271b", "184784", "f7cd40", "f3ecdc", "1b1b1b"],
    brushes: ["填色", "横分", "竖分"],
    hints: ["轻点填色，拖出一串节奏色块", "轻点横分，上下拖动连续切分", "轻点竖分，左右拖动连续切分"],
    mood: /简洁|抽象|几何|秩序|理性|现代|节奏|abstract|order/i,
    artwork: "",
  },
} as const;
export type Work = keyof typeof works;
export const workIds = Object.keys(works) as Work[];
export function isWork(id: unknown): id is Work {
  return typeof id === "string" && Object.hasOwn(works, id);
}

export const startingPigment: Record<Work, number> = {
  willow: 0,
  bamboo: 0,
  mist: 1,
  geese: 0,
  etch: 0,
  jatte: 3,
  petals: 3,
  wheat: 3,
  starry: 3,
  lilies: 3,
  wave: 3,
  grid: 2,
};

export type Encounter = { work: Work; after: number };

// Seeded draws keep an exhibition repeatable even when storage is disabled.
export function planEncounter(
  id: string,
  query: string,
  ids: string[],
  energy: number,
  recent: Work[] = [],
): Encounter | undefined {
  if (!ids.length) return;
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const draw = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const start = Math.max(1, Math.ceil(ids.length * 0.46));
  const end = Math.max(start, Math.min(ids.length - 1, Math.ceil(ids.length * 0.78)));
  const after = start + Math.floor(draw() * (end - start + 1));
  const candidates = workIds.filter((key) => !works[key].artwork || !ids.includes(works[key].artwork));
  const fresh = candidates.filter((key) => !recent.slice(-5).includes(key));
  const pool = fresh.length ? fresh : candidates.filter((key) => key !== recent.at(-1));
  const weights = pool.map(
    (key) =>
      1 + (works[key].mood.test(query) ? 4 : 0) + (key === "lilies" ? 1 - energy : key === "wave" ? energy : 0.5),
  );
  let ticket = draw() * weights.reduce((a, b) => a + b, 0);
  return { after, work: pool.find((_, i) => (ticket -= weights[i]!) <= 0) ?? pool[0]! };
}

export type Point = [number, number];
// No version means a first-edition stroke. Its original rendering stays available.
export type Stroke = {
  mode: number;
  color: string;
  size: number;
  sample?: Point;
  // Store the ordered source patches on this gesture, even if the bank later changes.
  motifs?: Motif[];
  style?: Work;
  points: Point[];
  // Version 3 keeps wet-oil strokes distinct from the second edition.
  version?: 2 | 3 | 4;
  seed?: number;
  // Milliseconds from the previous sample and normalized stylus pressure.
  dynamics?: [number, number][];
};
export type Cell = [number, number, number, number];

// Painted edges in the 1280 × 1298 scan, in proportions of the image.
export function initialCells(): Cell[] {
  return [
    [0.023, 0.021, 0.228, 0.305],
    [0.023, 0.363, 0.228, 0.71],
    [0.258, 0.021, 0.982, 0.71],
    [0.023, 0.736, 0.228, 0.977],
    [0.258, 0.736, 0.876, 0.977],
    [0.906, 0.736, 0.982, 0.833],
    [0.906, 0.876, 0.982, 0.977],
  ];
}
export function divide(cells: Cell[], [x, y]: Point, mode: number, gap: number) {
  const i = cells.findIndex(([l, t, r, b]) => x >= l && x <= r && y >= t && y <= b);
  if (i < 0) return;
  const cell = cells[i]!;
  if (!mode) return cell;
  const axis = mode === 1 ? 1 : 0;
  const cut = axis ? y : x;
  if (cut - cell[axis]! < gap + 0.014 || cell[axis + 2]! - cut < gap + 0.014) return;
  const a: Cell = [...cell],
    b: Cell = [...cell];
  a[axis + 2] = cut - gap;
  b[axis] = cut + gap;
  cells.splice(i, 1, a, b);
  const stripe: Cell = [...cell];
  stripe[axis] = cut - gap;
  stripe[axis + 2] = cut + gap;
  return stripe;
}
// Keep the brush engine off the viewing path. The room loads it with the scans.
export const loadPainter = () => import("./paint");
