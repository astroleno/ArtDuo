import type { CurationIntentPlan } from "@artduo/contracts";
import type { WebArtwork } from "./release-catalog";
import type { parseViewingIntent } from "./viewing-intent";

// Motion and emotional weight are independent. A moving scene of celebration
// or wind can serve a high-energy opening without an unrequested threat.
const incident = /献祭|人祭|行刑|刑场|斩首|受难|殉难|搏杀|尸体|流血|刺杀|屠杀|绞刑|杀戮|处决|遇害|持刃.{0,9}(?:人|童)|\b(?:sacrifice of|execution of|massacre|crucifixion|crucified|beheading|martyrdom|murder|assassination|slaughter|corpse|torture)\b/iu;
const request = /献祭|人祭|殉难|行刑|刑场|宗教|圣经|暴力|受难|搏杀|悲剧|刺杀|处决|屠杀|\b(?:sacrifice|martyrdom|violence|biblical|religious|crucifixion|execution|tragedy|murder)\b/iu;
const denied = /未见|看不出|没有|无法确认|不要|不想看|不含|避开|排除|\b(?:no|without|avoid|not)\b/iu;
function positive(text: string, pattern: RegExp) {
  return text.split(/[，,。；;.!?！？]/u).some(part => pattern.test(part) && !denied.test(part));
}
export function seriousSubject(work: WebArtwork) {
  const review = work.visualEvidenceUnavailable ? undefined : work.visualEvidence;
  return review?.facts.war === "present" || review?.facts.death === "present"
    || positive(work.title, incident) || positive(review?.observation ?? "", incident);
}

// Apply only to fresh shortlists. A stored route keeps the original eligibility
// rules and works. Never discard the only way to meet a restrictive request.
export function preferLighterSubjects(works: WebArtwork[], query: string, plan: CurationIntentPlan,
  intent: ReturnType<typeof parseViewingIntent>) {
  if (intent.allowIntense || intent.artists.length || intent.artworkTitles?.length || /《[^》]+》/u.test(query)
    || positive(query, request) || works.length <= plan.artworkCount) return works;
  if (!intent.rest && !intent.bright && !plan.wantsRelief &&
    !/累|疲惫|吵闹|紧绷|放松|静下来|安静|舒缓|庆祝|开心|愉快|轻快|活力|轻松|\b(?:quiet|tired|cheerful|celebrate|calm|restful|relax|unwind)\b/iu.test(query)) return works;
  const lighter = works.filter(work => !seriousSubject(work));
  return lighter.length >= plan.artworkCount ? lighter : works;
}
