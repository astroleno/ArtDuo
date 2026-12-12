import type { WebArtwork } from "./release-catalog";

const denied = /不确定|未能确认|无法确定|看不清|无法看清|疑似|似乎|不要|不想|不能|别看|别有|排除|没有|未见|未画|不见|不含|不带|并非|不可见|不清楚|看不[到见]|无法辨认|难以辨认|无法确认|\b(?:no|not|without|exclude|unclear|unconfirmed)\b/iu;
const viewing = /^(?:请)?(?:给我?|挑选?|找|选)(?:一|两|三|四|五|六|几|些|[0-9])|(?:^|^请|^我|想|希望|要|能|可以)(?:看见|看到|看看|看点|看|欣赏|辨认)|留意|看得到|看得见|画(?:面|中|里)|\b(?:show|see|view|look at|depict|depicting|can spot|visible|look for|focus on)\b/iu;
const comparison = /好像|仿佛|像.{0,24}(?:一样|那样)|(?:情绪|心情|感受|思绪|感觉).{0,10}像|\b(?:feels? like|as if|reminds? me of)\b/iu;
const segmenter = typeof Intl.Segmenter === "function" && Intl.Segmenter.supportedLocalesOf(["zh-Hans"]).length
  ? new Intl.Segmenter("zh-Hans", { granularity: "word" }) : undefined;
export const WORD_BOUNDARY_SEGMENTATION = segmenter && process.versions.icu ? `zh-Hans-word-icu-${process.versions.icu}` : undefined;
const hanWord = /^\p{Script=Han}+$/u;
const englishWord = /^[a-z]{4,}$/u;
const functionWords = new Set([
  "的", "地", "得", "和", "与", "或", "及", "跟", "也", "都", "而", "但", "又", "是", "有", "在", "于", "从", "到", "向",
  "上", "下", "中", "里", "内", "外", "旁", "边", "前", "后", "来", "去", "我", "你", "他", "她", "它", "这", "那",
  "其", "幅", "件", "张", "个", "只", "把", "被", "着", "了", "过", "所", "之", "请", "想", "要", "看", "画",
  "一", "二", "两", "三", "四", "五", "六", "七", "八", "九", "十",
  "以及", "或者", "还有", "同时", "画中", "画里", "画面", "作品", "想看", "希望", "看看", "看到", "看见", "可见", "能看", "留意",
  "about", "also", "from", "here", "into", "look", "show", "some", "that", "their", "them", "then", "there", "these",
  "they", "this", "those", "through", "towards", "view", "want", "what", "when", "where", "which", "with", "would", "your",
]);

function phrases(text: string) {
  const normalized = text.normalize("NFKC").toLowerCase();
  const result = new Map<string, number>();
  if (!segmenter) return result;
  let tails: Array<{ text: string; length: number }> = [];
  for (const { segment, isWordLike } of segmenter.segment(normalized)) {
    if (!isWordLike || functionWords.has(segment) || !hanWord.test(segment)) {
      if (isWordLike && !functionWords.has(segment) && englishWord.test(segment)) result.set(segment, 3);
      tails = [];
      continue;
    }
    const length = [...segment].length;
    // Keep the internal boundary in the key as well as both outer boundaries.
    tails = [...tails.map(prior => ({ text: `${prior.text} ${segment}`, length: prior.length + length })),
      { text: segment, length }].filter(term => term.length <= 4);
    for (const term of tails) if (term.length >= 2) result.set(term.text, term.length);
  }
  return result;
}

const splitClauses = (text: string) => text.split(/[。；;.!?\n，,]/u);
// Use whole visual terms only. A shared group can suggest another candidate,
// but never changes admission, named works or the deterministic stage winner.
const groups = [
  ["海浪", "巨浪", "波浪", "浪花", "浪头", "涌浪", "海涛"],
  ["倒影", "倒映", "映出", "水中倒影"],
  ["水面", "水上", "湖面", "河面", "江面", "水中", "池塘", "池水", "积水", "河水", "湖水"],
  ["树木", "树群", "树干", "树林", "树丛", "枯树", "枝叶", "树冠"],
  ["房屋", "房子", "屋子", "房舍", "村舍", "屋顶", "民居", "小屋"],
  ["天空", "天际", "云天", "夜空", "蓝天", "晴空"],
  ["山岭", "山峰", "山峦", "远山", "群山", "山脉"],
  ["骑马", "骑乘", "马背", "骑手"],
  ["餐桌", "桌面", "桌子", "桌边", "桌旁"],
  ["室内", "房间", "屋内", "屋里"],
  ["花朵", "花卉", "鲜花", "花丛", "花束"],
  ["人群", "众人", "多人", "人们"],
  ["窗户", "窗口", "窗前", "窗台", "窗边"],
  ["飞鸟", "鸟群", "群鸟", "鸟儿"],
  ["落日", "日落", "夕阳", "晚霞"],
];
const concept = new Map(groups.flatMap(([key, ...words]) => [key!, ...words].map(word => [word, key!] as const)));
type PostingList = Map<string, Set<string>>;
const observationIndexes = new WeakMap<readonly WebArtwork[], { reviewed: number; byPhrase: PostingList; byConcept: PostingList }>();

function indexTerm(index: PostingList, term: string, id: string) {
  const ids = index.get(term);
  if (ids) ids.add(id);
  else index.set(term, new Set([id]));
}

function observationIndex(artworks: readonly WebArtwork[]) {
  const cached = observationIndexes.get(artworks);
  if (cached) return cached;
  const byPhrase: PostingList = new Map(), byConcept: PostingList = new Map();
  let reviewed = 0;
  for (const artwork of artworks) {
    const review = artwork.visualEvidence;
    if (artwork.visualEvidenceUnavailable || review?.reviewer !== "local-image-review" || review.artworkId !== artwork.id
      || review.imagePath !== artwork.imageUrl || !/^sha256:[a-f0-9]{64}$/u.test(review.imageSha256)) continue;
    reviewed++;
    for (const clause of splitClauses(review.observation)) {
      if (denied.test(clause)) continue;
      for (const phrase of phrases(clause).keys()) {
        indexTerm(byPhrase, phrase, artwork.id);
        const group = concept.get(phrase.replaceAll(" ", ""));
        if (group) indexTerm(byConcept, group, artwork.id);
      }
    }
  }
  const index = { reviewed, byPhrase, byConcept };
  observationIndexes.set(artworks, index);
  return index;
}

// Exact matches keep all token boundaries. Related terms get a smaller vote.
export function visualPhraseRecall(query: string, artworks: readonly WebArtwork[]) {
  const tokens = new Map<string, number>();
  for (const clause of splitClauses(query)) {
    if (!viewing.test(clause) || denied.test(clause) || comparison.test(clause)) continue;
    for (const [phrase, size] of phrases(clause)) tokens.set(phrase, size);
  }
  const result = new Map<string, number>();
  if (!tokens.size) return result;
  const { reviewed, byPhrase, byConcept } = observationIndex(artworks);
  for (const [phrase, size] of tokens) {
    const ids = byPhrase.get(phrase);
    if (!ids || ids.size / reviewed > (size === 2 ? .025 : .08)) continue;
    const score = size === 2 ? .16 : .20;
    for (const id of ids) if (score > (result.get(id) ?? 0)) result.set(id, score);
  }
  const requested = new Set<string>();
  for (const phrase of tokens.keys()) {
    const group = concept.get(phrase.replaceAll(" ", ""));
    if (group) requested.add(group);
  }
  const matches = new Map<string, number>();
  for (const group of requested) {
    const ids = byConcept.get(group);
    if (!ids) continue;
    for (const id of ids) {
      matches.set(id, (matches.get(id) ?? 0) + 1);
      if (requested.size === 1 && ids.size / reviewed <= .05 && !result.has(id)) result.set(id, .14);
    }
  }
  // Common terms only contribute together in the same verified scan. Repeated
  // synonyms for one detail do not count as additional evidence.
  for (const [id, count] of matches) {
    if (count >= 2) result.set(id, Math.max(result.get(id) ?? 0, count === requested.size ? .26 : .19));
  }
  return result;
}
