// Keep short wishes, emoji and emoticons. Separators alone don't give a
// fresh retrieval enough to work with. Saved exhibitions bypass this check.
export function hasViewingWish(query: string): boolean {
  return /[^\s，、。？！：；,…!?.:;\u200b\ufeff]/u.test(query);
}
