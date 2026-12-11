import type { CurationIntentPlan } from "@artduo/contracts";
import { hasExplicitArtworkOrder } from "./afterglow-selection";
import { DEPARTMENT_HAND_CAP, handOf } from "./artwork-hand";
import { artworkOffering } from "./artwork-offering";
import type { WebArtwork, WebReleaseCatalog } from "./release-catalog";
import type { StageAssignment } from "./semantic-selection";
import { STAGE_RERANK_POOL_SIZE, type StageCandidate } from "./stage-rerank";

const EPSILON = 1e-9;
const VISUAL_MATCH = /^(?:subject|primary-subject|title-subject|stage-subject|reviewed-focus|focus|stage-space|stage-light|pixels|medium):/u;

function reviewedEnergy(work?: WebArtwork) {
  if (work?.visualEvidence && !work.visualEvidenceUnavailable) return artworkOffering(work).arousal;
}

/** Repair a reversed entrance to the closing stage by changing only its first work. */
export function refineClosingTurn({ catalog, query, plan, assignments, pools }: {
  catalog: Pick<WebReleaseCatalog, "artworkById">; query: string; plan: CurationIntentPlan;
  assignments: StageAssignment[]; pools: StageCandidate[][];
}): StageAssignment[] | undefined {
  if (assignments.length < 4 || hasExplicitArtworkOrder(query) || /《[^》]+》/u.test(query)
    || assignments.some(work => work.evidence.includes("catalog:name"))) return;
  const lastStage = assignments.at(-1)!.stageIndex;
  const entry = assignments.findIndex(work => work.stageIndex === lastStage);
  if (entry < 1 || plan.stages[lastStage]?.role !== "afterglow") return;
  const before = assignments[entry - 1]!, after = assignments[entry]!;
  const target = plan.stages[lastStage]!.arousal - plan.stages[before.stageIndex]!.arousal;
  if (Math.abs(target) + EPSILON < .10 || after.evidence.includes("rule:afterglow-fit")) return;

  const artwork = (id: string) => catalog.artworkById.get(id);
  const previousEnergy = reviewedEnergy(artwork(before.artworkId));
  const original = artwork(after.artworkId);
  const energy = reviewedEnergy(original);
  if (!original || previousEnergy === undefined || energy === undefined || (energy - previousEnergy) * target >= 0) return;
  const following = assignments[entry + 1];
  const nextEnergy = following && reviewedEnergy(artwork(following.artworkId));
  if (following && nextEnergy === undefined) return;

  const pool = pools[lastStage];
  if (!pool || pool.length > STAGE_RERANK_POOL_SIZE || !pool.some(c => c.artworkId === after.artworkId)) return;
  const used = new Set(assignments.map(work => work.artworkId));
  const hands = assignments.flatMap(work => { const art = artwork(work.artworkId); return art ? [handOf(art)] : []; });
  const evidence = after.evidence.filter(tag => VISUAL_MATCH.test(tag));
  const oldError = Math.abs(energy - previousEnergy - target);
  let best: StageCandidate | undefined;
  let lowestCost = Infinity;
  for (const candidate of pool) {
    if (used.has(candidate.artworkId) || candidate.score < after.score - .12 || !evidence.every(tag => candidate.evidence.includes(tag))) continue;
    const work = artwork(candidate.artworkId);
    const candidateEnergy = reviewedEnergy(work);
    if (!work || candidateEnergy === undefined) continue;
    const hand = handOf(work);
    if (hand && hand !== handOf(original) && hands.filter(value => value === hand).length >= DEPARTMENT_HAND_CAP) continue;
    const delta = candidateEnergy - previousEnergy;
    const error = Math.abs(delta - target);
    if (delta * target <= 0 || oldError - error + EPSILON < .04) continue;
    if (nextEnergy !== undefined && Math.abs(candidateEnergy - nextEnergy) > Math.max(.15, Math.abs(energy - nextEnergy)) + EPSILON) continue;
    const cost = error + Math.max(0, after.score - candidate.score);
    if (cost < lowestCost - EPSILON) { best = candidate; lowestCost = cost; }
  }
  if (!best) return;
  const route = [...assignments];
  route[entry] = { ...best, stageIndex: lastStage, evidence: [...best.evidence, "rule:closing-turn"] };
  return route;
}
