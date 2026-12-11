export interface ProviderUsage {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens?: number;
}

/** Keep only counts actually supplied by the provider, including explicit zeroes. */
export function readProviderUsage(value: unknown): ProviderUsage | undefined {
  if (!value || typeof value !== "object") return;
  const fields = value as Record<string, unknown>;
  const count = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
  const input = fields.prompt_tokens, output = fields.completion_tokens;
  if (!count(input) || !count(output)) return;
  const details = fields.prompt_tokens_details as { cached_tokens?: unknown } | null | undefined;
  const cached = fields.prompt_cache_hit_tokens ?? details?.cached_tokens;
  return { inputTokens: input, outputTokens: output,
    ...(count(cached) && cached <= input ? { cachedInputTokens: cached } : {}) };
}
