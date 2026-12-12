import type { WebArtwork } from "./release-catalog";

const denied = /不要|不想|不能|别看|别有|排除|没有|未见|未画|不见|不含|不带|并非|不可见|不清楚|看不[到见]|无法辨认|难以辨认|无法确认|\b(?:no|not|without|exclude|unclear|unconfirmed)\b/iu;
const viewing = /(?:^|^请|^我|想|希望|要|能|可以)(?:看见|看到|看看|看点|看|欣赏|辨认)|留意|看得到|看得见|画(?:面|中|里)|\b(?:show|see|view|look at|depict|depicting|can spot|visible|look for|focus on)\b/iu;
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
const observationIndexes = new WeakMap<readonly WebArtwork[], { reviewed: number; byPhrase: Map<string, Set<string>> }>();

function observationIndex(artworks: readonly WebArtwork[]) {
  const cached = observationIndexes.get(artworks);
  if (cached) return cached;
  const byPhrase = new Map<string, Set<string>>();
  let reviewed = 0;
  for (const artwork of artworks) {
    const review = artwork.visualEvidence;
    if (artwork.visualEvidenceUnavailable || review?.reviewer !== "local-image-review" || review.artworkId !== artwork.id
      || review.imagePath !== artwork.imageUrl || !/^sha256:[a-f0-9]{64}$/u.test(review.imageSha256)) continue;
    reviewed++;
    for (const clause of splitClauses(review.observation)) {
      if (denied.test(clause)) continue;
      for (const phrase of phrases(clause).keys()) {
        const ids = byPhrase.get(phrase);
        if (ids) ids.add(artwork.id);
        else byPhrase.set(phrase, new Set([artwork.id]));
      }
    }
  }
  const index = { reviewed, byPhrase };
  observationIndexes.set(artworks, index);
  return index;
}

// Both sides must have identical token boundaries.
export function visualPhraseRecall(query: string, artworks: readonly WebArtwork[]) {
  const tokens = new Map<string, number>();
  for (const clause of splitClauses(query)) {
    if (!viewing.test(clause) || denied.test(clause) || comparison.test(clause)) continue;
    for (const [phrase, size] of phrases(clause)) tokens.set(phrase, size);
  }
  const result = new Map<string, number>();
  if (!tokens.size) return result;
  const { reviewed, byPhrase } = observationIndex(artworks);
  for (const [phrase, size] of tokens) {
    const ids = byPhrase.get(phrase);
    if (!ids || ids.size / reviewed > (size === 2 ? .025 : .08)) continue;
    const score = size === 2 ? .16 : .20;
    for (const id of ids) if (score > (result.get(id) ?? 0)) result.set(id, score);
  }
  return result;
}
