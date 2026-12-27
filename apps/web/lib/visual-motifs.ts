import type { WebArtwork } from "./release-catalog";

// A noun alone cannot establish the scale or number the visitor specified.
export const giantWave = /巨浪|滔天.{0,3}浪|巨大.{0,4}浪|浪[头峰].{0,5}(?:高耸|巨大|高过)/u;
export const highMountain = /高山|高峰|(?:高耸|巍峨|高峻).{0,4}[山峰]|[山峰].{0,4}(?:高耸|巍峨|高峻)/u;
export const mountainRange = /群山|山脉|山峦|山岭连绵|层[层叠]的?(?:山峰|远山|山岭)|[多几数两三]座.{0,3}山|远山.{0,5}(?:重叠|连绵|层叠|起伏)/u;

// Broader than token equality, narrower than a semantic neighbour. Request
// language and what a reviewer can actually see need not use the same words.
type Cue = readonly [string, RegExp, RegExp?];
const cues: Cue[] = [
  ["mountain", /山峰|远山|山脉|群山|高山|山峦|雪山|[的有里看]山(?:[景水峰地]+)?(?:$|\s)|\bmountains?\b/iu, /山峰|山峦|山脉|远山|山体|群山|高山|山坡|雪山|青山|富士山|山石|山谷/u],
  ["waves", /波浪|浪花|巨浪|海浪|浪头|\bwaves?\b/iu, /波浪|浪花|巨浪|海浪|浪头|白浪|翻卷|波涛|碎浪|海水拍/u],
  ["sitting", /坐着|围坐|坐下|坐在|端坐|坐姿|\b(?:sitting|seated)\b/iu, /[坐座]姿|围坐|坐下|坐在|坐于|端坐|坐着|坐靠|独坐|并坐|席地|坐像|坐到|跪坐|静坐|倚坐/u],
  ["house", /屋子(?!里)|房子|屋顶|屋舍|木屋|房屋|房舍|小屋|\bhouses?\b/iu, /房子|房屋|村舍|屋顶|木屋|屋舍|屋子|屋宇|民居|农舍|房舍|茅屋|小屋|白屋|楼房|低屋/u],
  ["flower", /鲜花|花朵|花束|花枝|开花|插花|野花|\bflowers?\b/iu, /花朵|花瓣|花丛|花草|花束|花枝|开花|花卉|郁金香|茉莉花|野花|玫瑰|莲花|菊花|向日葵|牡丹|荷花/u],
  ["inside", /室内|屋子里|房间里|屋内|屋里|\bindoor[s]?\b/iu, /室内|屋内|屋里|房间|内室|门帘|床边|地板|室中|卧室|客厅/u],
  ["jar", /陶罐|瓷罐|瓦罐|\bjars?\b/iu, /陶罐|瓷罐|瓦罐|罐子|陶壶/u],
  ["piano", /钢琴|键盘乐器|\bpianos?\b/iu, /钢琴|键盘乐器|琴键|羽管键琴/u],
  ["street", /街道|街上|街边|过街|马路|\bstreets?\b/iu, /街道|石街|街角|街边|街口|街市|街上|大街|街景|马路|街面|沿街/u],
  ["mill", /风车|磨坊|\bwindmills?\b/iu, /风车|磨坊|风磨/u],
  ["snow", /积雪|雪景|雪地|雪原|白雪|飘雪|下雪|落雪|\bsnow\w*/iu, /积雪|雪地|雪景|白雪|覆雪|雪峰|雪山|雪原|雪覆盖|雪中|雪白的地面|冰雪|落雪/u],
  ["cloud", /云层|云朵|云彩|积云|乌云|白云|晚霞|\bclouds?\b/iu, /云层|云带|积云|云朵|白云|云团|浮云|云块|乌云|浓云|暗云|薄云|厚云|阴云|云彩|晚霞|云气/u],
  ["sail", /船帆|帆船|风帆|白帆|帆影|扬帆|\bsails?\b/iu, /桅帆|帆船|船帆|帆影|扬帆|白帆|风帆|帆布船|帆面/u],
  ["mast", /桅杆|船桅|\bmasts?\b/iu, /桅杆|桅帆|船桅|[双三]桅/u],
  ["folds", /衣[纹褶]|裙褶|衣服褶|褶纹|褶皱|衣袖|垂坠|\b(?:drapery|folds)\b/iu, /衣[纹褶]|褶[纹皱裥]|皱褶|褶裙|裙褶|袖褶|布褶|衣料.{0,6}垂|袍褶/u],
  ["herd", /牛群|放牛|牧牛|牛羊|奶牛|黄牛|\b(?:cows?|cattle)\b/iu, /牛群|水牛|公牛|母牛|小牛|群牛|头牛|奶牛|黄牛|牧牛|放牛|卧牛|牛羊|牛犊|牛只|牛在|牛和/u],
  ["carriage", /马车|马拉车|\b(?:horse[- ]drawn|carriages?)\b/iu, /马车|马匹?拉[着的]?车|马匹?牵引.{0,4}车/u],
  ["leading-horse", /牵着?(?:一匹)?马|牵引马|\bleading (?:a )?horse\b/iu, /牵着?(?:[一两]匹)?[白黑棕]?马|牵引马|牵[着住]?.{0,3}马缰/u],
  ["rider", /骑[乘马士手]|马背|\b(?:riders?|riding)\b/iu, /骑[乘马手士]|马背|跨坐.{0,5}马|乘马|坐骑|骑在/u],
  ["boat", /小船|渔船|舟船|船只|渡船|\bboats?\b/iu, /小舟|木船|船只|渔船|船帆|帆船|小船|轮船|渡船|船头/u],
  ["birds", /水鸟|飞鸟|鸟群|群鸟|\bbirds?\b/iu, /水鸟|飞鸟|鸟群|群鸟|鸟飞|飞雁|白鹭|鸥鸟|海鸥/u],
  ["steps", /楼梯|阶梯|石阶|台阶|\bstairs?\b/iu, /楼梯|阶梯|石阶|台阶|梯级|踏步/u],
  ["arch", /拱门|拱窗|拱形|\barch(?:es|ed)?\b/iu, /拱门|拱窗|拱形|门拱|拱廊|券门/u],
  ["stone-bridge", /石桥|\bstone bridges?\b/iu, /石桥|石拱桥|石砌.{0,4}桥/u],
  ["wooden-bridge", /木桥|\bwooden bridges?\b/iu, /木桥|木板桥|木制.{0,4}桥/u],
  ["bridge", /拱桥|石桥|木桥|桥梁|小桥|\bbridges?\b/iu, /石桥|拱桥|桥洞|桥拱|桥梁|小桥|木桥|桥面|桥身|桥横/u],
  ["tree-shadow", /树影|树木的?影子|树的?倒影/u, /树影|树[木枝干冠林群]?[^\n]{0,6}(?:影子|投影|倒影)|映[着出][^\n]{0,6}树/u],
  ["reflection", /倒影|倒映|水中映|水中.{0,5}影|水面映|\breflections?\b/iu, /倒影|倒映|映入水|水中映|映在水|水面映|映着|映出|投映|水中.{0,7}影|水面.{0,7}影/u],
  ["tree", /树木|树干|树林|树丛|大树|树枝|枝叶|一棵树|松树|柳树|\btrees?\b/iu, /树[木枝干冠林丛群影叶梢荫]|树与|树下|树旁|树间|松林|枝干|树根|树枝|树在|树围|枯枝|树环|林木|[松柳大高小棵行枯裸老]树|枝叶/u],
  ["sky", /天空|夜空|云天|蓝天|天幕|\bsky\b/iu, /天空|夜空|云天|蓝天|天际|天色|天光/u],
  ["horizon", /地平线|天际线|海平线|\bhorizon\b/iu, /地平线|海平线|天际线|水天|天边|远方的?天际/u],
  ["rest", /歇息|歇着|躺卧|躺着|\b(?:resting|reclining)\b/iu, /坐[在着于姿]|端坐|坐下|席地|坐靠|坐到|围坐|倚坐|斜倚|静坐|坐像|躺|卧[于在姿]|睡眠|歇息/u],
  ["gesture", /奔跑|跑步|扭转|舞动|跳舞|舞蹈|起舞|动作幅度|运动感|\b(?:running|dancing)\b/iu, /奔跑|奔向|奔走|跳舞|舞蹈|起舞|跳跃|挥动|舞动|扭[动转身]|转身|跃起|扬起|抬臂|举起|高举/u],
  ["table", /桌边|桌面|桌上|餐桌|桌旁|桌前|围桌|\btable\b/iu, /围桌|桌[边子面旁上前布]|餐桌|书桌|圆桌|方桌/u],
  ["arrangement", /陈设|摆放|摆列|陈列的|摆在|\barranged objects\b/iu, /陈列|摆放|放置|摆[着有在]|散[落放置]|堆[叠放]|排列|并排|排开|[桌台][上面].{0,8}[杯盘瓶碗壶罐果]|[杯盘瓶碗壶罐果].{0,8}[桌台][上面]/u],
  ["vessel", /瓷瓶|花瓶|瓶罐|木桶|水桶|\bvases?\b/iu, /木桶|水桶|陶罐|瓦罐|花瓶|陶壶|瓷瓶|罐子|瓶罐/u],
  ["still-life", /静物|陈设|摆放的?物|物件|器物|\bstill life\b/iu, /静物|摆放|陈列|摆[有着在]|放置|并排|器皿|瓶罐|花瓶|物件|散放|瓷盘|果盘|水果|果篮|陶罐|桌[上面].{0,6}[盘瓶壶杯果]/u],
  ["music", /音乐|(?<!键盘)乐器|小提琴|乐手|\bmusic\b/iu, /乐器|弹奏|演奏|小提琴|钢琴|竖琴|笛子|吹奏|弦乐|乐手|击鼓/u],
  ["moon", /月亮|月光|月夜|明月|\bmoon\b/iu, /月亮|月光|满月|明月|圆月|弯月|新月|月牙/u],
  ["rain", /雨天|下雨|雨中|雨景|\brain\b/iu, /雨[中天滴丝伞幕水]|打伞|撑伞|下雨/u],
];
const negative = /不要|别给|不看|不想|不需要|避开|排除|没有|不含|不见|未见|不确定|不清楚|并无|看不出|似乎|疑似|看不[到清]|像.{1,18}一样|未能|不能|难以|无法|不足以|不易辨|未确认|难辨|看不准|难确认|不明确|是否为|形似|疑为|看不明|\b(?:no|not|don['’]t|cannot|without|avoid|exclude)\b/iu;

function boundObservation(art: WebArtwork) {
  const review = art.visualEvidence;
  if (!review || art.visualEvidenceUnavailable || review.reviewer !== "local-image-review"
    || review.artworkId !== art.id || review.imagePath !== art.imageUrl || !/^sha256:[a-f0-9]{64}$/u.test(review.imageSha256)) return "";
  return review.observation;
}

export function reviewedObservation(art: WebArtwork) {
  return boundObservation(art).split(/[，。！？；,;.!?\n]/u).filter(t => !negative.test(t)).join("\n");
}

// New selections and visitor-facing descriptions may rely on a clause only
// when the reviewer affirmed it. Keep the old reader for saved lake routes.
const uncertain = /可能|未必|仿佛|好像|如同|类似|并非|未辨|不明|不易|无法|不详|尚未|难以|难[辨认]|难确认|或许|不可见|是否|不一定|像是|近似|形如|未[能见]|没有|看似|疑[为似]|不能|看不|未发现|不像|轮廓模糊|\b(?:unclear|might|possibly|resembl\w*|unconfirmed)\b/iu;
export function confirmedObservation(art: WebArtwork) {
  // A qualifier can govern an entire list ("未见帆船，桅杆或飞鸟").
  // A completed qualification ("背景不能确认") can instead finish a clause.
  const clauses: string[] = [];
  for (const sentence of boundObservation(art).split(/[。！？；;.!?\n]/u)) {
    for (const part of sentence.split(/[，,]/u)) {
      if (negative.test(part) || uncertain.test(part) || /无(?!边|际|尽|数|垠|云)|不等同|不代表|并不是|不作为/u.test(part)) {
        if (/(?:不能|未能|无法|难以)(?:可靠|清楚)?(?:确认|辨认|判断)\s*$/u.test(part)) continue;
        break;
      }
      if (part.trim()) clauses.push(part.trim());
    }
  }
  return clauses.join("\n");
}

const descriptions: Record<string,string> = {
  mill:"风车", snow:"积雪", cloud:"云层", sail:"船帆", mast:"桅杆", house:"房屋", flower:"花朵",
  sitting:"坐姿", inside:"室内", "tree-shadow":"树影", tree:"树木", reflection:"倒影", table:"桌子", jar:"陶罐",
  street:"街道", rain:"雨景", mountain:"山", piano:"键盘乐器", sky:"天空", moon:"月亮",
  carriage:"马车", "leading-horse":"牵马", waves:"海浪", bridge:"桥", rider:"骑乘", birds:"飞鸟", herd:"牛群", boat:"船",
};
const separate = /或者|或是|或|分别|依次|轮流|先.{0,18}再|随后|然后|最后|走向|转向|过渡到|从.+到|《|\b(?:or|then|finally|from)\b/iu;

export function visualMotifs(query: string) {
  const normalized = query.normalize("NFKC").replace(/能不能|可不可以|有没有/gu, "");
  const terms = normalized.split(/[，。！？；,;.!?\n]/u).filter(t => !negative.test(t)).join(" ");
  const asked = cues.filter(([, match]) => match.test(terms));
  const joint = !separate.test(query) && !negative.test(normalized)
    ? asked.map(([key]) => key).filter(key => descriptions[key]) : [];
  // When specific movements are named, only those movements count.
  // A raised hand can suggest energy but does not establish a dance.
  const actions = ([
    [/奔跑|跑步|\brunning\b/iu, /奔跑|跑步|奔向|跑向|飞跑|疾跑|奔走/u],
    [/跳舞|舞蹈|起舞|舞动|\bdancing\b/iu, /跳舞|舞蹈|起舞|舞动|舞姿|舞者/u],
    [/扭转/u, /扭转|扭身|扭动|转身/u],
  ] as const).filter(([request]) => request.test(terms));
  const sail = /船帆|风帆|白帆|扬帆|\bsails?\b/iu.test(terms);
  const flying = /飞鸟|飞雁|\bflying birds?\b/iu.test(terms);
  const herd = /牛群|群牛|\bherd\b/iu.test(terms);
  const folds = /衣褶|裙褶|褶纹|褶皱|褶裥|\bfolds?\b/iu.test(terms);
  const houses = /房子|屋子|房屋|房舍|屋舍|小屋|\bhouses?\b/iu.test(terms);
  const match = (art: WebArtwork): string[] => {
    if (!asked.length) return [];
    const text = confirmedObservation(art);
    if (!text) return [];
    return asked.flatMap(([key, request, visible]) => {
      const facts = art.visualEvidence?.facts;
      if (key === "gesture" && actions.length) {
        return facts?.people !== "absent" && actions.some(([, action]) => action.test(text)) ? [key] : [];
      }
      if ((key === "sail" || key === "mast") && facts?.boats === "absent") return [];
      if (key === "sail" && sail && !/船帆|白帆|扬帆|桅帆|风帆|帆影|帆面/u.test(text)) return [];
      if (key === "waves" && terms.includes("巨浪") && !giantWave.test(text)) return [];
      if (key === "mountain" && terms.includes("高山") && !highMountain.test(text)) return [];
      if (key === "mountain" && terms.includes("群山") && !mountainRange.test(text)) return [];
      if (key === "birds" && flying && !/飞鸟|飞雁|[鸟雁鸥鹤燕].{0,5}(?:飞翔|飞过|飞向|掠过|展翅|振翅)/u.test(text)) return [];
      if (key === "herd" && herd && !/群牛|牛群|牧牛|放牛|[两二三四五六七八九十几数多]头[小奶黄水公母]?牛/u.test(text)) return [];
      if (key === "folds" && folds && !/褶|皱/u.test(text)) return [];
      if (key === "house" && houses && /宫殿|教堂|庙宇|神殿|寺院/u.test(text)
        && !/房屋|屋舍|房舍|民居|村舍|[低农木小]屋/u.test(text)) return [];
      if (key === "waves" && /翻卷/u.test(text) && !/浪|波涛|海水拍/u.test(text)) return [];
      if (key === "arrangement" && facts?.stillLife !== "present") return [];
      if (key === "arrangement" && /盘[内中]|盛在|分布于桌|[杯盘壶].{0,12}桌布/u.test(text)) return [key];
      if (key === "still-life" && facts?.stillLife === "present") return [key];
      if (key === "inside" && facts?.interior === "present") return [key];
      return (visible ?? request).test(text) ? [key] : [];
    });
  };
  // Prefer direct evidence over a loose synonym. In a relational query
  // two objects in the same scan can still be quite far apart.
  const expansive = /一大片|大面积|大半|辽阔|占满|广阔|开阔|充满|vast|expansive/iu.test(terms);
  const prominent = /占据|占满|大半|大片|大面积|宽阔|广阔|开阔|铺满|横贯|笼罩|覆盖|密布/u;
  const strength = (art: WebArtwork, details: string[]) => {
    if (!details.length) return 0;
    const text = confirmedObservation(art);
    if (!text) return 0;
    const facts = art.visualEvidence?.facts;
    const matched = asked.filter(([key]) => details.includes(key));
    let score = matched.some(([, request]) => request.test(text)) ? .055 : 0;
    if (expansive && matched.some(([, request, visible]) => text.split("\n").some(
      clause => prominent.test(clause) && (visible ?? request).test(clause)))) score += .18;
    if (details.includes("still-life") && facts?.stillLife === "present" && facts.people === "absent") score += .18;
    // A held accessory is not evidence of an arrangement. Prefer groups of
    // objects placed on a surface to a lone item in a portrait.
    if (details.includes("arrangement") && details.includes("still-life") && facts?.stillLife === "present") {
      if (/果[盘篮]|[杯碗盘瓶篮壶罐碟]|水果|苹果|桃子|梨子|面包|器皿|食物|器物|物件/u.test(text)) score += .17;
      if (/木桌|桌[面前上布]|台面|白布|盘[内中]/u.test(text) && facts.people !== "present") score += .16;
      // A composition of several distinct objects carries more evidence of
      // placement than a single vessel filled with flowers.
      if (new Set(text.match(/杯|碗|盘|壶|罐|瓶|篮|小刀|器皿|食物|面包|苹果|桃子|葡萄|梨/g)).size >= 2) score += .13;
    }
    if (details.includes("gesture") && facts?.people === "present"
      && /[人男女童农民].{0,12}(?:跳舞|起舞|奔跑|扭转|舞动|跳跃|高举|挥动)|(?:起舞|奔跑|跳舞|扭转|舞动)的?[人男女童]/u.test(text)) score += .13;
    if ((details.includes("sail") || details.includes("mast")) && facts?.boats === "present") score += .075;
    if (details.includes("folds") && /衣褶|[衣裙袖袍布].{0,6}褶|裙褶|袍褶/u.test(text)) score += .08;
    if (details.includes("house") && houses && /屋舍|民居|房舍|村舍|[农木小低]屋|房屋/u.test(text)) score += .09;
    if (details.includes("reflection") && details.includes("tree") &&
      /映[出着现有]?[^\n]{0,9}树|树[^\n]{0,9}倒[影映]|水[中面][^\n]{0,7}树影/u.test(text)) score += .16;
    if (details.includes("table") && details.includes("sitting") &&
      /坐[^\n]{0,9}桌|桌[^\n]{0,9}坐/u.test(text)) score += .13;
    return score;
  };
  return Object.assign(match, { joint, strength });
}

// Only name details we can verify in the chosen works. This is an observation
// about this exhibition, never a claim that the museum has no exact match.
export function partialMatchNotice(query: string, works: WebArtwork[]) {
  const match = visualMotifs(query);
  const { joint } = match;
  if (!works.length || joint.length < 2 || joint.length > 4) return;
  const matches = works.map(match);
  if (matches.some(keys => joint.every(k => keys.includes(k)))) return;
  const seen = joint.filter(k => matches.some(keys => keys.includes(k)));
  if (seen.length < 1) return;
  const labels = (keys:string[]) => keys.map(key => descriptions[key]).join("、");
  if (seen.length === joint.length) return `这次找到的${labels(joint)}分布在不同作品里。`;
  return `这次选到的作品里可以看到${labels(seen)}，还没能确认${labels(joint.filter(k => !seen.includes(k)))}。`;
}
