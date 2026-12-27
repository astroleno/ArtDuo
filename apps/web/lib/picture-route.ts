import { parseCurationIntentPlan, type CurationIntentPlan, type VisualSubject } from "@artduo/contracts";
import { requestedArtworkCount } from "../../api/src/services/curation/intent-planner";
import type { WebArtwork } from "./release-catalog";
import { confirmedObservation, giantWave, highMountain, mountainRange } from "./visual-motifs";

// A stop is a literal request for a visible detail. Require both a bound
// review and the applicable subject fact. A ship need not have a visible mast.
type Stop = readonly [name: RegExp, visible: RegExp, search: string, energy: number, subject?: VisualSubject, also?: VisualSubject];
const stops: Stop[] = [
  [/^(?:海浪|波涛)$/, /海浪|浪花|白浪|巨浪|浪头|波涛|破浪|波浪|碎浪/u, "ocean breaking waves surf foam", .8, "sea"],
  [/^巨浪$/, giantWave, "enormous towering waves", .89, "sea"],
  [/^(?:海岸|海岸线)$/, /海岸|海边|海滩|海滨|沿海|海湾.{0,8}岸|岸.{0,8}海湾/u, "coastline seashore coastal rocks beach", .45, "sea"],
  [/^(?:河流|河水|河面)$/, /河流|河面|河水|河岸|河道|河滩|河谷.{0,5}水|江面|江水/u, "river water riverbank", .27, "water"],
  [/^(?:湖面|湖水)$/, /湖面|湖水|湖泊|湖畔|湖岸/u, "calm lake water lakeshore", .16, "water"],
  [/^(?:月光|月亮|月夜|月色)$/, /月光|月亮|明月|满月|弯月|圆月|月点|月与|月色|月牙/u, "moonlit night moon in the sky", .19, "moon"],
  [/^(?:树林|森林|林间)$/, /树林|林间|林中|密林|树木|林地|林木|森林|松林|树丛|树干/u, "woodland trees trunks forest", .34, "forest"],
  [/^远山$/, /远山|远[方处景端].{0,8}山|山.{0,6}远处/u, "distant mountains landscape", .28, "mountain"],
  [/^山峰$/, /山峰|高峰|峰顶|山顶|岩峰|雪峰|尖峰/u, "mountain peaks", .4, "mountain"],
  [/^高山$/, highMountain, "tall towering mountains", .47, "mountain"],
  [/^群山$/, mountainRange, "mountain range", .37, "mountain"],
  [/^(?:田野|农田)$/, /田野|田地|麦田|农田|田间|田埂|庄稼|耕地|稻田/u, "fields farmland crops countryside", .28],
  [/^(?:街道|街景)$/, /街道|街巷|石街|街头|街角|街边|街口|街市|街上|街景/u, "street scene buildings", .55, "architecture"],
  [/^(?:城市|城镇)$/, /城市|城镇|都市|市区|街市|街景|城区|市街|市中心/u, "cityscape town buildings streets", .53, "architecture"],
  [/^(?:小径|小路)$/, /小径|小路|小道|林径|山径|土路|田间.{0,4}路|步道|小巷/u, "footpath path country lane", .27],
  [/^树影$/, /树影|树[木枝干冠林群]?[^\n]{0,6}(?:影子|投影|倒影)|树木倒映/u, "tree shadows or tree reflections", .21],
  [/^(?:雪景|雪地|积雪)$/, /积雪|雪地|雪景|覆雪|雪原|冰雪|白雪|雪中|雪覆盖/u, "winter snow snowy landscape", .24],
  [/^(?:鲜花|花朵|花卉)$/, /花朵|花瓣|花束|花枝|鲜花|花丛|开花|荷花|莲花|菊花|玫瑰|牡丹|郁金香|向日葵/u, "flowers blossoms petals", .48, "flowers"],
  [/^睡莲$/, /睡莲/u, "water lilies lily pond flowers", .16, "flowers", "water"],
  [/^花瓶$/, /花瓶|瓶[里中内].{0,6}插|插.{0,6}花.{0,4}瓶/u, "flower vase", .25],
  [/^(?:室内|屋内|房间)$/, /室内|屋内|屋里|房间|卧室|客厅|内室|室中/u, "room interior indoor", .27, "interior"],
  [/^静物$/, /静物|摆放|陈列|果[盘篮]|茶壶|盘子|瓷盘|水果|器物|花瓶|罐子|瓶罐|陶罐|器皿|瓷瓶|桌[上面].{0,6}[杯盘壶果]/u, "still life objects tabletop", .23, "stillLife"],
  [/^帆船$/, /帆船|船帆|白帆|扬帆|桅帆|风帆|帆影/u, "sailing boats sails water", .5, "boats"],
  [/^(?:小船|小舟)$/, /小船|小舟|小艇|小[木帆渔]船|小型.{0,2}船/u, "small boat on water", .29, "boats"],
  [/^(?:船|船只|船舶)$/, /船|舟|帆影/u, "boats ships", .43, "boats"],
  [/^(?:桅杆|船桅)$/, /桅杆|船桅|桅帆|[双三]桅/u, "ship masts boats rigging", .43, "boats"],
  [/^船帆$/, /船帆|白帆|风帆|扬帆|桅帆|帆影/u, "sails of a sailing boat", .5, "boats"],
  [/^(?:窗边|窗前|窗旁)(?:读书|阅读)的人$/, /窗[边旁前下].{0,12}(?:阅读|读书)|(?:读书|阅读).{0,12}窗[边前旁下]/u, "person reading by a window", .19, "people"],
  [/^(?:坐在窗[边前旁]|窗[边前旁]坐着)的人$/, /坐[在于靠]?[^坐\n]{0,6}窗[边前旁下]|窗[边前旁下].{0,6}坐/u, "seated person by window", .2, "people"],
  [/^(?:读书|阅读|看书)的人$/, /阅读|读书|看书|读着书|翻阅/u, "person reading book", .19, "people"],
  [/^(?:(?:跳舞|起舞|舞蹈)的人|舞者)$/, /跳舞|舞蹈|起舞|舞姿|舞者|舞女|舞动|芭蕾/u, "people dancing dancers", .78, "people"],
  [/^(?:骑马的人|骑手)$/, /骑马(?!雕|像|塑)|骑[在着于乘].{0,9}马|马背上的?|马上的?[人男妇女君]|骑手/u, "horseback rider", .61, "people"],
  [/^白马$/, /白马|白色的?马/u, "white horse", .46],
  [/^小狗$/, /小狗|小犬|幼犬/u, "small dog", .44],
  [/^牛群$/, /牛群|群牛|[两二三四五六七八九十数几多]头[黄奶水母公小]?牛/u, "herd of cattle cows", .38],
  [/^飞鸟$/, /飞鸟|飞雁|[鸟雁鸥鹤燕].{0,5}(?:飞翔|飞过|飞向|掠过|展翅|振翅)|(?:飞过|振翅).{0,4}(?:鸟|雁群|群雁|海鸥)/u, "birds flying overhead", .61],
  [/^倒影$/, /倒影|倒映|映在水|映入水|水[面中].{0,6}映[出着]|水[面中].{0,6}树影/u, "reflections on water", .21, "water"],
  [/^木桥$/, /木桥|木板桥|木制.{0,3}桥|木质.{0,3}桥/u, "wooden bridge", .36],
  [/^石桥$/, /石桥|石拱桥|石砌.{0,4}桥/u, "stone bridge", .36],
  [/^风车$/, /风车|风磨/u, "windmill", .46],
  [/^(?:衣纹|衣褶)$/, /衣[褶纹]|裙褶|袍褶|袖褶|[袖袍衣布裙].{0,6}(?:褶皱|皱褶)|褶皱.{0,5}[衣袍裙袖]/u, "draped clothing folds pleats", .32, "people"],
  [/^楼梯$/, /楼梯|梯级|旋梯|楼梯间/u, "staircase steps stairs", .37],
  [/^(?:瀑布|飞瀑)$/, /瀑布|飞瀑|水瀑/u, "waterfall cliff", .61, "waterfall", "water"],
  [/^(?:日落|落日|夕阳)$/, /夕阳|落日|日落|暮色中的太阳/u, "sunset evening light", .26],
  [/^(?:雨景|雨天)$/, /雨[中天滴丝幕水景帘]|下雨|阵雨/u, "rainy weather landscape or street", .35],
  [/^下雨$/, /雨[滴丝幕帘]|下雨|降雨/u, "rain falling", .35],
  [/^(?:肖像|肖像画)$/, /肖像|头像|半身像|面部|面孔/u, "portrait face", .28, "portrait"],
];
const stopFor = (label: string) => stops.find(([pattern]) => pattern.test(label));

// Parse the whole utterance. Only wrappers that do not change the visual
// constraint may be removed. Counts attached to individual stops stay intact.
const countAtStart = /^(?:十二|十一|[一二两三四五六七八九十几]|1[012]|[1-9])(?:幅|件|张)(?:画作|画(?![里中面了着有])|作品)?,?/u;
const countAtEnd = /,(?:一共|共|给我|选|来)?(?:十二|十一|[一二两三四五六七八九十]|1[012]|[1-9])(?:幅|件|张)(?:画作?|作品)?(?:就好|即可)?$/u;

function pictureLabel(raw: string) {
  const noun = raw.replace(/^(?:画里|画中|画面中)?(?:有|画着|画了|画有|关于|能看到|描绘)/u, "")
    .replace(/的(?:画作?|作品)$/u, "");
  const action = noun.match(/^人(?:正在|在)(读书|看书|阅读|跳舞|起舞)$/u);
  if (action) return action[1] + "的人";
  if (/^水面上?的倒影$/u.test(noun)) return "倒影";
  return noun;
}

export interface PictureRoute {
  plan: CurationIntentPlan;
  first: Stop;
  last?: Stop;
}

// “有没有月亮的画？” asks for a moon. Outside the full literal grammar,
// “没有” must keep its usual exclusion semantics, including in old links.
export function pictureIntentText(query: string, picture?: PictureRoute) {
  return picture ? query.replace(/有\s*没\s*有/u, "想看") : query;
}

/** Recognise only the entire wish. An extra clause, title, modifier,
 * exclusion, third stop or unrecognised detail needs the full planner. */
export function pictureRoute(query: string): PictureRoute | undefined {
  if (query.length > 80) return;
  const normalized = query.normalize("NFKC").replace(/\s+/gu, "").replace(/(?:吗|呢|吧)?[。!?]*$/u, "");
  const quiet = normalized.startsWith("安静一点,");
  const text = quiet ? normalized.slice("安静一点,".length) : normalized;
  const request = text.replace(/^(?:请问?|能不能|能否|能(?=给我|带我|先|从|选)|可不可以|可以)?(?:我)?(?:想要?看看?|看看|给我(?:看看?)?|让我看看?|带我(?:看看?)?|帮我选|有没有|选|来)?/u, "");
  if (countAtStart.test(request) && countAtEnd.test(request)) return;
  const body = request.replace(countAtStart, "").replace(countAtEnd, "");
  const pair = body.match(/^(?:我想|想要?|希望)?先看看?(.{1,12}?),?(?:然后再?|再|最后)看看?(.{1,12})$/u)
    ?? body.match(/^(?:我想|想要?|希望)?先?从(.{1,12}?)(?:开始|出发)?,?(?:慢慢|渐渐|逐渐|再|然后)?(?:走向|转向|走到|过渡到|到)(.{1,12})$/u)
    ?? body.match(/^(.{1,12}?)看完,?再(?:去)?看看?(.{1,12})$/u)
    ?? body.match(/^(?:先是)?(.{1,12}?),然后是(.{1,12})$/u);
  const label = pictureLabel(pair?.[1] ?? body);
  const destination = pair && pictureLabel(pair[2]!);
  const first = stopFor(label), last = destination && stopFor(destination);
  const artworkCount = requestedArtworkCount(text) ?? 6;
  if (!first || (quiet && !pair) || (pair && (!last || last === first || artworkCount < 2))) return;
  const end = last || first;
  const labels = last ? [label, "目光的转折", destination!] : [label, "靠近细节", "再看一眼"];
  const searches = [first[2], last ? first[2] + " " + last[2] : first[2] + " close details", end[2] + " composition"];
  const plan = parseCurationIntentPlan({
    schemaVersion: 1, artworkCount, wantsRelief: quiet, pace: quiet ? "slow" : end[3] > .6 ? "active" : "medium",
    currentFeeling: "未陈述情绪", desiredExperience: quiet ? normalized : body,
    stages: searches.map((search, i) => {
      const energy = first[3] + (end[3] - first[3]) * i / 2;
      const arousal = quiet ? Math.min(.25, energy) : energy;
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
  const seen = ([, visible, , , subject, also]: Stop) => (!subject || facts[subject] === "present")
    && (!also || facts[also] === "present")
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
