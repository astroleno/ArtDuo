// Run on the origin with its private ARTDUO_STATE_DIR. UTC date is optional.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { runtimeDirectories, projectRootFromCwd } from "../../api/src/runtime/environment";
import type { ProviderUsage } from "../../api/src/runtime/provider-usage";

const day = process.argv[2] ?? new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) throw new Error("Supply a UTC date in YYYY-MM-DD format");
const directory = path.join(runtimeDirectories(projectRootFromCwd()).state, "provider-events");
// Finishes are appended to the reservation day's log even across midnight.
const rows = new Map<string, { kind?: string; model?: string; usage?: ProviderUsage; event: string }>();
const file = path.join(directory, day + ".jsonl");
if (existsSync(file)) {
  for (const line of readFileSync(file, "utf8").trim().split("\n").filter(Boolean)) {
    const event = JSON.parse(line);
    const kind = event.kind === "intent" && event.maxOutputTokens === 600 ? "rerank" : event.kind;
    rows.set(event.id, { ...rows.get(event.id), ...event, ...(kind ? { kind } : {}) });
  }
}
const totals = new Map<string, { requests: number; pending: number; missingUsage: number; reported: number;
  inputTokens: number; outputTokens: number; cachedInputTokens: number; cacheReported: number }>();
for (const row of rows.values()) {
  const key = [row.model, row.kind].join("/");
  const group = totals.get(key) ?? { requests: 0, pending: 0, missingUsage: 0, reported: 0,
    inputTokens: 0, outputTokens: 0, cachedInputTokens: 0, cacheReported: 0 };
  totals.set(key, group);
  group.requests++;
  if (row.event !== "finished") { group.pending++; continue; }
  if (!row.usage) { group.missingUsage++; continue; }
  group.reported++;
  group.inputTokens += row.usage.inputTokens;
  group.outputTokens += row.usage.outputTokens;
  if (row.usage.cachedInputTokens !== undefined) {
    group.cacheReported++;
    group.cachedInputTokens += row.usage.cachedInputTokens;
  }
}
console.log(JSON.stringify({ day, byModelAndTask: Object.fromEntries(totals) }, null, 2));
