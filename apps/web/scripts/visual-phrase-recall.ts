import type { WebArtwork } from "../lib/release-catalog";

const denied = /不要|不想|不能|别看|别有|排除|没有|未见|未画|不见|不含|不带|并非|不可见|不清楚|无法辨认|难以辨认|无法确认|\b(?:no|not|without|exclude|unclear|unconfirmed)\b/iu;
const viewing = /(?:^|^请|^我|想|希望|要|能|可以)(?:看见|看到|看看|看点|看|欣赏|辨认)|留意|看得到|看得见|画(?:面|中|里)|\b(?:show|see|view|look at|depict|depicting|can spot|visible|look for|focus on)\b/iu;
const comparison = /好像|仿佛|像.{0,24}(?:一样|那样)|(?:情绪|心情|感受|思绪|感觉).{0,10}像|\b(?:feels? like|as if|reminds? me of)\b/iu;

function phrases(text: string) {
  const normalized = text.normalize("NFKC").toLowerCase();
  const grams = new Map<string, number>();
  for (const word of normalized.matchAll(/[a-z]{4,}/gu)) grams.set(word[0], 3);
  for (const match of normalized.matchAll(/\p{Script=Han}+/gu)) {
    const run = Array.from(match[0]);
    for (const size of [2, 3, 4]) for (let start = 0; start + size <= run.length; start++) {
      grams.set(run.slice(start, start + size).join(""), size);
    }
  }
  return grams;
}

// Frozen offline trial. Rare character substrings can cross word boundaries,
// so an observed score boost does not establish an actual visual concept match.
export function visualPhraseRecall(query: string, artworks: readonly WebArtwork[]) {
  const clauses = query.split(/[。；;.!?\n，,]/u);
  const tokens = new Map<string, number>();
  for (const clause of clauses) {
    if (!viewing.test(clause) || denied.test(clause) || comparison.test(clause)) continue;
    for (const [phrase, size] of phrases(clause)) tokens.set(phrase, size);
  }
  if (!tokens.size) return new Map<string, number>();
  const counts = new Map<string, number>();
  const hits = new Map<string, Set<string>>();
  let reviewed = 0;
  for (const artwork of artworks) {
    const review = artwork.visualEvidence;
    if (artwork.visualEvidenceUnavailable || review?.reviewer !== "local-image-review" || review.artworkId !== artwork.id
      || review.imagePath !== artwork.imageUrl || !/^sha256:[a-f0-9]{64}$/u.test(review.imageSha256)) continue;
    reviewed++;
    const found = new Set<string>();
    for (const clause of review.observation.split(/[。；;.!?\n，,]/u)) {
      if (denied.test(clause)) continue;
      for (const phrase of phrases(clause).keys()) if (tokens.has(phrase)) found.add(phrase);
    }
    if (!found.size) continue;
    hits.set(artwork.id, found);
    for (const phrase of found) counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
  }
  const result = new Map<string, number>();
  for (const [id, matches] of hits) {
    const best = Math.max(0, ...[...matches].map(phrase => {
      const size = tokens.get(phrase)!;
      const frequency = counts.get(phrase)! / reviewed;
      if (frequency > (size === 2 ? .025 : .08)) return 0;
      return size === 2 ? .16 : .20;
    }));
    if (best > 0) result.set(id, best);
  }
  return result;
}
