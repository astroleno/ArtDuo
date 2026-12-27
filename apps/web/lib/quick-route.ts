import { parseCurationIntentPlan } from "@artduo/contracts";
import { simpleViewingPlan } from "../../api/src/services/curation/simple-viewing-plan";
import { giantWave } from "./visual-motifs";

// A deliberately small grammar. Both endpoints must be accounted for, as
// must every other clause. Unknown subjects and exclusions go to the planner.
const directions = [
  [/^(?:宁静|平静|安静|舒缓|柔和|静谧|安静的画面)$/, "still compositions quiet soft light", .18, /静坐|静立|静物|仿佛静止|平静|静水|宁静|静止|独坐|停泊|低头|闭目/u],
  [/^(?:安静的|平静的|静静的|宁静的)?(?:湖面|水面|静水|湖水|倒影)$/, "still water glassy reflections calm shore", .15, /平静.{0,6}[海水湖河]|[海水湖河]面.{0,4}平静|静水|水面.{0,6}倒影|倒映/u],
  [/^(?:翻涌的?|汹涌的?|翻滚的?|奔腾的?)?(?:大海|浪花|海浪|波涛|巨浪|风浪)$/, "rough sea large breaking waves foam spray", .81, /浪花|浪头|波涛|海浪|巨浪|白浪|浪尖|波浪|翻卷|翻涌/u],
  [/^(?:明亮|亮堂|阳光灿烂|温暖的阳光|晴朗)$/, "sunlight luminous landscape bright open sky", .45, /日光|阳光|晴朗|亮光|明亮|光照/u],
  [/^(?:明亮又?|越来越)?(?:热闹|喧闹|活泼|欢快|有活力|有动感|充满活力|热烈|活跃)(?:的人群)?$/, "lively crowd bright daylight rhythmic gestures movement", .76, /人群|聚集|飞奔|起舞|奔跑|追逐|舞蹈|疾驰|舞动|挥动|热闹|欢庆/u],
  [/^(?:夜色|月光|月夜|夜晚)$/, "moonlight night quiet dark sky", .21, /月光|满月|月亮|夜色|夜空|夜间|月夜/u],
  [/^(?:黄昏|日落|夕阳|傍晚)$/, "sunset evening light warm horizon", .3, /黄昏|日落|夕阳|落日|晚霞|暮色/u],
] as const;
// Match the actual subject of each stop, not just its energy. A dramatic
// scene on a coastline is insufficient when the opening asks for a wave.
const endpoint = (text: string) => directions.find(([pattern]) => pattern.test(text));

export const lakeObservation = /湖面|湖水|湖岸|湖畔|湖泊/u;
export const isLakeStop = (label: string) => /湖面|湖水/u.test(label) && Boolean(endpoint(label));
export function directedObservation(label: string) {
  if (label.includes("巨浪")) return giantWave;
  if (isLakeStop(label)) return lakeObservation;
  return endpoint(label)?.[3];
}

export function quickRoute(query: string) {
  if (query.length > 84 || /不要|不想|不看|没有|只看|排除|别|避开|《|》|除了|但|或者|还是/u.test(query)) return;
  let text = query.replace(/\s+/gu, "").replace(/[。！!]+$/u, "");
  const feeling = text.match(/^(?:我)?(?:今天|现在|刚刚)?(?:聚会散场了|提不起精神|心情低落|很开心|好累|有点累|有点烦|刚下班|脑子有点吵)[，,。]/u)?.[0];
  if (feeling) text = text.slice(feeling.length);
  const count = text.match(/^(?:我)?(?:想要看|想看|给我|来|看看|带我看)?(三|四|五|六|七|八|九|十|1[012]|[3-9])(?:幅|张|件)(?:画作?|作品)?[，,。]?/u);
  const number = count?.[1];
  const artworkCount = number ? Number(number) || "〇一二三四五六七八九十".indexOf(number) : 6;
  if (count) text = text.slice(count[0].length);
  if (/^(?:我)?(?:想要?|希望)?(?:缓一?口气|放空一下|静静|歇一会儿?|安静一下|慢下来|放松一会儿?|静下来)$/u.test(text)) {
    return { ...simpleViewingPlan("想静一静")!, artworkCount, currentFeeling: feeling?.slice(0,-1) ?? "未陈述情绪" };
  }
  const portrait = /^(?:我想看|想看|看看)?人物画[，,](?:重点看|想看|关注)?(?:衣纹|衣褶|布料的垂坠|褶皱|裙褶)(?:(?:、|和|与)(?:衣纹|衣褶|布料的垂坠|褶皱|裙褶))*(?:[，,]雕塑也?可以)?$/u.test(text);
  // Both clauses must be fully covered by the same endpoint vocabulary.
  // Never discard unknown modifiers, exclusions or a third stop.
  const pair = text.match(/^(?:我想|想要?|希望)?先看(?:看)?(.{1,12}?)[，,]?(?:再|然后|最后)看(?:看)?(.{1,12})$/u);
  const journey = pair ?? text.match(/^(?:我想|想要?|希望)?先?从(.{1,12}?)(?:开始|出发)?[，,]?(?:慢慢|渐渐|逐渐|再|然后|最后)?(?:走向|走到|转向|过渡到|停在|来到|到)(.{1,12}?)(?:[，,]最后(?:停在|留在)(最有活力的地方|安静的地方))?$/u);
  const from = journey && endpoint(journey[1]!);
  const to = journey && endpoint(journey[2]!);
  if (!portrait && (!from || !to || from === to || (journey?.[3] && ((to[2] > .6) !== journey[3].includes("活力") || to[2] === .45)))) return;
  const a = from?.[2] ?? .3, b = to?.[2] ?? .26;
  const water = from && to && [from,to].every(([,s]) => /water|sea /u.test(s));
  const rising = b > a;
  const labels = portrait ? ["衣袍的轮廓","袖口的褶皱","垂落的布料"] :
    [journey![1]!, water ? "沿着水岸" : rising ? "颜色渐亮" : "让视野展开", journey![2]!];
  const searches = portrait ? ["portrait draped robe hanging garment","figure pleated sleeves fabric folds","portrait hanging drapery folded cloth"] :
    [from![1], water ? "seascape shore ripples water horizon" : rising ? "bright landscape daylight people walking" : "evening landscape horizon open sky", to![1]];
  return parseCurationIntentPlan({
    schemaVersion:1, artworkCount, wantsRelief: !portrait && b < a, pace: rising ? "active" : "slow",
    currentFeeling: feeling?.slice(0,-1) ?? "未陈述情绪", desiredExperience: text,
    stages: searches.map((search, i) => {
      const arousal = a + (b-a) * i/2;
      return { label:labels[i], query:isLakeStop(labels[i]!) ? "calm lake water lakeshore still reflections" : search, role:["threshold","turn","afterglow"][i],
        transitionIntent:i === 2 ? "hold" : rising ? "push" : "drift",
        signals:portrait ? ["portrait","drapery"] : arousal > .6 ? ["animated"] : arousal < .3 ? ["quiet"] : ["breezy"],
        arousal, valence:.59, tension:.08 + .26*arousal, wonder:.37, intimacy:portrait ? .67 : .39 };
    }),
  });
}
