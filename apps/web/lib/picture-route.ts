import { parseCurationIntentPlan, type CurationIntentPlan, type VisualSubject } from "@artduo/contracts";
import { requestedArtworkCount } from "../../api/src/services/curation/intent-planner";
import type { WebArtwork } from "./release-catalog";
import { confirmedObservation } from "./visual-motifs";

// A stop is a literal request for a visible detail. Require both a bound
// review and the applicable subject fact. A ship need not have a visible mast.
type Stop = readonly [name: RegExp, visible: RegExp, search: string, energy: number, subject?: VisualSubject];
const stops: Stop[] = [
  [/^(?:海浪|波涛|巨浪)$/, /海浪|浪花|白浪|巨浪|浪头|波涛|破浪|波浪|碎浪/u, "ocean breaking waves surf foam", .8, "sea"],
  [/^(?:湖面|湖水)$/, /湖面|湖水|湖泊|湖畔|湖岸/u, "calm lake water lakeshore", .16, "water"],
  [/^(?:月光|月亮|月夜)$/, /月光|月亮|明月|满月|弯月|圆月|月点|月与|月色|月牙/u, "moonlit night moon in the sky", .19, "moon"],
  [/^(?:树林|森林|林间)$/, /树林|林间|林中|密林|树木|林地|林木|森林|松林|树丛|树干/u, "woodland trees trunks forest", .34, "forest"],
  [/^远山$/, /远山|远[方处景端].{0,8}山|山.{0,6}远处/u, "distant mountains landscape", .28, "mountain"],
  [/^(?:雪景|雪地|积雪)$/, /积雪|雪地|雪景|覆雪|雪原|冰雪|白雪|雪中|雪覆盖/u, "winter snow snowy landscape", .24],
  [/^(?:鲜花|花朵|花卉)$/, /花朵|花瓣|花束|花枝|鲜花|花丛|开花|荷花|莲花|菊花|玫瑰|牡丹|郁金香|向日葵/u, "flowers blossoms petals", .48, "flowers"],
  [/^(?:室内|屋内|房间)$/, /室内|屋内|屋里|房间|卧室|客厅|内室|室中/u, "room interior indoor", .27, "interior"],
  [/^静物$/, /静物|摆放|陈列|果[盘篮]|茶壶|盘子|瓷盘|水果|器物|花瓶|罐子|瓶罐|陶罐|器皿|瓷瓶|桌[上面].{0,6}[杯盘壶果]/u, "still life objects tabletop", .23, "stillLife"],
  [/^帆船$/, /帆船|船帆|白帆|扬帆|桅帆|风帆|帆影/u, "sailing boats sails water", .5, "boats"],
  [/^(?:桅杆|船桅)$/, /桅杆|船桅|桅帆|[双三]桅/u, "ship masts boats rigging", .43, "boats"],
  [/^船帆$/, /船帆|白帆|风帆|扬帆|桅帆|帆影/u, "sails of a sailing boat", .5, "boats"],
  [/^(?:窗边|窗前|窗旁)(?:读书|阅读)的人$/, /窗[边旁前下].{0,12}(?:阅读|读书)|(?:读书|阅读).{0,12}窗[边前旁下]/u, "person reading by a window", .19, "people"],
  [/^(?:坐在窗[边前旁]|窗[边前旁]坐着)的人$/, /坐[在于靠]?[^坐\n]{0,6}窗[边前旁下]|窗[边前旁下].{0,6}坐/u, "seated person by window", .2, "people"],
  [/^牛群$/, /牛群|群牛|[两二三四五六七八九十数几多]头[黄奶水母公小]?牛/u, "herd of cattle cows", .38],
  [/^飞鸟$/, /飞鸟|飞雁|[鸟雁鸥鹤燕].{0,5}(?:飞翔|飞过|飞向|掠过|展翅|振翅)|(?:飞过|振翅).{0,4}(?:鸟|雁群|群雁|海鸥)/u, "birds flying overhead", .61],
  [/^倒影$/, /倒影|倒映|映在水|映入水|水[面中].{0,6}映[出着]|水[面中].{0,6}树影/u, "reflections on water", .21, "water"],
  [/^木桥$/, /木桥|木板桥|木制.{0,3}桥|木质.{0,3}桥/u, "wooden bridge", .36],
  [/^石桥$/, /石桥|石拱桥|石砌.{0,4}桥/u, "stone bridge", .36],
  [/^风车$/, /风车|风磨/u, "windmill", .46],
  [/^(?:衣纹|衣褶)$/, /衣[褶纹]|裙褶|袍褶|袖褶|[袖袍衣布裙].{0,6}(?:褶皱|皱褶)|褶皱.{0,5}[衣袍裙袖]/u, "draped clothing folds pleats", .32, "people"],
  [/^楼梯$/, /楼梯|梯级|旋梯|楼梯间/u, "staircase steps stairs", .37],
  [/^(?:瀑布|飞瀑)$/, /瀑布|飞瀑|水瀑/u, "waterfall cliff", .61, "waterfall"],
  [/^(?:日落|落日|夕阳)$/, /夕阳|落日|日落|晚霞|暮色中的太阳/u, "sunset evening light", .26],
  [/^(?:雨景|雨天|下雨)$/, /雨[中天滴丝幕水]|下雨/u, "rain falling", .35],
  [/^(?:肖像|肖像画)$/, /肖像|头像|半身像|面部|面孔/u, "portrait face", .28, "portrait"],
];
const stopFor = (label: string) => stops.find(([pattern]) => pattern.test(label));

export interface PictureRoute {
  plan: CurationIntentPlan;
  first: Stop;
  last?: Stop;
}

/** Recognise only the entire wish. An extra clause, title, modifier,
 * exclusion, third stop or unrecognised detail needs the full planner. */
export function pictureRoute(query: string): PictureRoute | undefined {
  if (query.length > 80) return;
  const text = query.normalize("NFKC").replace(/\s+/gu, "").replace(/[。!]+$/u, "");
  const prefix = text.match(/^(?:我)?(?:想要看|想看|看看|给我|带我看|来)?(?:(?:十二|十一|[一二两三四五六七八九十]|1[012]|[1-9])(?:幅|件|张)(?:画作?|作品)?[,]?)?/u)![0];
  const body = text.slice(prefix.length);
  const pair = body.match(/^(?:我想|想要?|希望)?先看看?(.{1,12}?),?(?:然后|再|最后)看看?(.{1,12})$/u)
    ?? body.match(/^(?:我想|想要?|希望)?先?从(.{1,12}?)(?:开始|出发)?,?(?:慢慢|渐渐|再|然后)?(?:走向|转向|走到|过渡到|到)(.{1,12})$/u);
  if (!pair && !prefix) return;
  const label = pair?.[1] ?? body.replace(/^有/u, "").replace(/的(?:画作?|作品)$/u, "");
  const first = stopFor(label), last = pair && stopFor(pair[2]!);
  const artworkCount = requestedArtworkCount(query) ?? 6;
  if (!first || (pair && (!last || last === first || artworkCount < 2))) return;
  const end = last || first;
  const labels = last ? [label, "目光的转折", pair![2]!] : [label, "靠近细节", "再看一眼"];
  const searches = [first[2], last ? first[2] + " " + last[2] : first[2] + " close details", end[2] + " composition"];
  const plan = parseCurationIntentPlan({
    schemaVersion: 1, artworkCount, wantsRelief: false, pace: end[3] > .6 ? "active" : "medium",
    currentFeeling: "未陈述情绪", desiredExperience: body,
    stages: searches.map((search, i) => {
      const arousal = first[3] + (end[3] - first[3]) * i / 2;
      return { label: labels[i], query: search, role: ["threshold", "turn", "afterglow"][i],
        transitionIntent: i === 2 ? "hold" : end[3] > first[3] ? "push" : "drift",
        signals: arousal > .6 ? ["animated"] : arousal < .3 ? ["quiet"] : ["breezy"],
        arousal, valence: .57, tension: .1 + .22 * arousal, wonder: .37, intimacy: .43 };
    }),
  });
  return { plan, first, last: last || undefined };
}

// A work belonging to both stops makes a natural bridge. Sort the turn
// first-only, both, last-only, even if a late work has a higher vector score.
export function picturePosition(route: PictureRoute, artwork: WebArtwork): 0 | 1 | 2 | undefined {
  const text = confirmedObservation(artwork);
  if (!text) return;
  const facts = artwork.visualEvidence!.facts;
  const seen = ([, visible, , , subject]: Stop) => (!subject || facts[subject] === "present")
    && (subject !== "stillLife" || facts.portrait !== "present") && visible.test(text);
  const first = seen(route.first);
  if (!route.last) return first ? 1 : undefined;
  const last = seen(route.last);
  return first ? (last ? 1 : 0) : last ? 2 : undefined;
}

export function savedPictureRoute(query: string, version?: number) {
  if (version !== 3) return;
  const route = pictureRoute(query);
  if (!route) throw new TypeError("The saved picture route does not match this request");
  return route;
}

export function belongsToStage(position: number | undefined, stage: number) {
  return position !== undefined && (position === 1 || stage === 1 || stage === position);
}

export function pictureNotice(route: PictureRoute, shown: WebArtwork[], requested?: number) {
  const first = route.plan.stages[0]!.label, last = route.plan.stages[2]!.label;
  if (!shown.length) return "这次还没找到能看清「" + first + (route.last ? "」或「" + last : "") + "」的作品。";
  if (route.last) {
    const positions = shown.map(work => picturePosition(route, work));
    const opening = positions.some(position => belongsToStage(position, 0));
    const closing = positions.some(position => belongsToStage(position, 2));
    if (!opening || !closing) return "这次只找到能看清「" + (opening ? first : last) + "」的作品，「" + (opening ? last : first) + "」还没能确认。";
    if (shown.length === 1) return "「" + first + "」和「" + last + "」出现在同一件作品里。";
  }
  if (requested && shown.length < requested) {
    return "你想看 " + requested + " 件，这次有 " + shown.length + " 件能看清" + (route.last ? "你要找的画面" : "「" + first + "」") + "。";
  }
}
