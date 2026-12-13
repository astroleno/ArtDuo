import type { CurationIntentPlan } from "@artduo/contracts";
import { hasExplicitArtworkOrder } from "./afterglow-selection";
import { handOf, DEPARTMENT_HAND_CAP } from "./artwork-hand";
import { reviewedObservation } from "./visual-motifs";
import { artworkOffering } from "./artwork-offering";
import type { WebArtwork, WebReleaseCatalog } from "./release-catalog";
import type { StageAssignment } from "./semantic-selection";
import type { StageCandidate } from "./stage-rerank";

// Keep the independent model readings out of ordering. Use the verified
// description to distinguish still figures from motion in similar palettes.
export function sceneEnergy(art: WebArtwork) {
  const text = reviewedObservation(art);
  const moving = /奔跑|奔腾|翻卷|翻涌|冲击|激浪|巨浪|风暴|高举|挥动|飞溅|起舞|舞蹈|舞动|跳跃|追逐|扭动|翻倒|密集人群|强烈动作|疾驰|奔向|人群围/u.test(text);
  const still = /静立|静坐|静水|平静|静止|平缓|端坐|垂首|闭目|低头|坐在|躺在|平坦|薄雾|倒影|停泊|泊岸|静物/u.test(text);
  const base = artworkOffering(art).arousal;
  if (moving) return base * .35 + .48;
  if (still) return base * .35 + .105;
  // Paper and monochrome drawing suppress chroma even in a busy scene.
  if (/人群|人们|多人|众人|聚集|行走|活动|劳动|围绕|互射|骑马/u.test(text)) return .26 + base * .48;
  if (/田野|地平线|远山|海面|水面|云层|草地|天际|湖面|河面|天空/u.test(text)) return .165 + base * .31;
  return .09 + base * .72;
}

// A distant vista and an unusual event can both draw the eye. Mere open
// framing is much less informative when every work is a landscape.
export function sceneWonder(art: WebArtwork, base = artworkOffering(art).wonder) {
  const text = reviewedObservation(art);
  if (!text) return base;
  const spectacle = /彩虹|闪电|雷电|瀑布|巨浪|翻卷|喷发|飞瀑|风暴|极光|星空|彗星|光环|金光|霞光|奇异|神话|幻想|飞翔|翅膀|高耸|陡峭|峭壁|悬崖/u.test(text);
  const depth = /俯瞰|仰视|峡谷|远景|远方|远山|层叠|山峦|地平线|天际线|延伸至远|通向远/u.test(text);
  const quiet = /平静|静止|平缓|平坦|空白|单色|轮廓线|素描|简略|低头|垂首|静坐/u.test(text);
  return Math.max(0, Math.min(1, base * .72 + .085 + (spectacle ? .21 : 0) + (depth ? .075 : 0) - (quiet ? .085 : 0)));
}

const protectedTag = /^(?:motif|focus|subject|medium|reviewed-focus|stage-subject|stage-space|stage-light|catalog):/u;

export function refineRhythm(catalog: Pick<WebReleaseCatalog,"artworkById">, query: string, plan: CurationIntentPlan,
  assignments: StageAssignment[], pools?: StageCandidate[][]): StageAssignment[] {
  if (!pools || assignments.length < 3 || hasExplicitArtworkOrder(query) || /《[^》]+》/u.test(query)
    || assignments.some(a => a.evidence.includes("catalog:name"))) return assignments;
  const stages = assignments.map(a => plan.stages[a.stageIndex]!);
  const target = stages.map(stage => stage.arousal);
  const accents = ["wonder", "intimacy", "valence", "tension"] as const;
  const changing = (values: number[]) => Math.max(...values) - Math.min(...values) >= .099;
  const paceChanges = changing(target);
  if (!paceChanges && !accents.some(axis => changing(stages.map(stage => stage[axis])))) return assignments;
  const offerings = new Map<string, ReturnType<typeof artworkOffering>>();
  const energies = new Map<string,number>();
  const route = assignments.slice();
  const art = (a: StageCandidate) => catalog.artworkById.get(a.artworkId)!;
  const energy = (a: StageCandidate) => {
    if (!energies.has(a.artworkId)) energies.set(a.artworkId, sceneEnergy(art(a)));
    return energies.get(a.artworkId)!;
  };
  const offering = (a: StageCandidate) => {
    if (!offerings.has(a.artworkId)) {
      const work = art(a);
      const offered = artworkOffering(work);
      offerings.set(a.artworkId, { ...offered, wonder: sceneWonder(work, offered.wonder) });
    }
    return offerings.get(a.artworkId)!;
  };
  const cost = (pos: number, candidate: StageCandidate, withAccents: boolean) => {
    let loss = paceChanges ? .38 * Math.abs(energy(candidate) - target[pos]!) : 0;
    for (const neighbor of [pos - 1, pos + 1]) {
      const adjacent = route[neighbor];
      if (!adjacent) continue;
      // Only deliberate turns carry weight. Flat sections are free to vary
      // in scale, mood and distance without forcing a cut at every work.
      if (withAccents) for (const axis of accents) {
        const change = stages[pos]![axis] - stages[neighbor]![axis];
        if (Math.abs(change) < .099) continue;
        const step = offering(candidate)[axis] - offering(adjacent)[axis];
        const reversal = step * Math.sign(change) < .025;
        loss += .4 * Math.abs(change - step) + (reversal ? .09 : 0);
      }
      if (!paceChanges) continue;
      const goal = target[pos]! - target[neighbor]!;
      const delta = energy(candidate) - energy(route[neighbor]!);
      loss += Math.abs(delta - goal) * (Math.abs(goal) >= .099 ? .82 : .28);
      if (Math.abs(goal) >= .099 && delta * Math.sign(goal) < .025) loss += .12;
    }
    return loss + Math.max(0, assignments[pos]!.score - candidate.score) * 1.5;
  };
  // Optimize against both neighbours, always within the originally admitted
  // shortlist. Two sweeps let the end of a stage inform its preceding slots.
  // A final pass can improve the other axes without undoing the pacing.
  for (let pass = paceChanges ? 0 : 2; pass < 3; pass++) {
    const refine = pass === 2;
    for (let i = 0; i < route.length; i++) {
      const pos = pass === 1 ? route.length - i - 1 : i;
      const origin = assignments[pos]!;
      if (origin.evidence.some(t => t.startsWith("rule:"))) continue;
      const tags = origin.evidence.filter(t => protectedTag.test(t));
      const pacing = cost(pos, route[pos]!, false);
      let best = refine ? cost(pos, route[pos]!, true) : pacing;
      for (const candidate of pools[origin.stageIndex] ?? []) {
        if (candidate.score < origin.score - .095 || !tags.every(t => candidate.evidence.includes(t))
          || route.some(a => a.artworkId === candidate.artworkId)) continue;
        const hand = handOf(art(candidate));
        if (hand && route.filter((a,j) => j !== pos && handOf(art(a)) === hand).length >= DEPARTMENT_HAND_CAP) continue;
        if (refine && paceChanges && cost(pos, candidate, false) > pacing + .025) continue;
        const loss = cost(pos, candidate, refine);
        if (loss + .035 >= best) continue;
        best = loss;
        route[pos] = { ...candidate, stageIndex: origin.stageIndex, evidence: [...candidate.evidence, "rule:rhythm"] };
      }
    }
  }
  return route.some((a,i) => a !== assignments[i]) ? route : assignments;
}
