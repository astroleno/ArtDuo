import type { WebArtwork } from "./release-catalog";

// Broader than token equality, narrower than a semantic neighbour. Request
// language and what a reviewer can actually see need not use the same words.
type Cue = readonly [string, RegExp, RegExp?];
const cues: Cue[] = [
  ["mill", /风车|磨坊|\bwindmills?\b/iu, /风车|磨坊|风磨/u],
  ["snow", /积雪|雪景|雪地|雪原|白雪|飘雪|雪山|\bsnow\w*/iu, /积雪|雪地|雪景|白雪|覆雪|雪峰|雪山|雪原|雪覆盖|雪中|雪白的地面|冰雪|落雪/u],
  ["cloud", /云层|云朵|云彩|积云|乌云|白云|晚霞|\bclouds?\b/iu, /云层|云带|积云|云朵|白云|云团|浮云|云块|乌云|浓云|暗云|薄云|厚云|阴云|云彩|晚霞|云气/u],
  ["sail", /船帆|桅杆|帆船|风帆|\b(?:sails?|masts?)\b/iu, /桅杆|桅帆|船桅|帆船|三桅|船帆|帆影|扬帆|白帆|风帆|帆布船/u],
  ["folds", /衣[纹褶]|裙褶|衣服褶|褶纹|褶皱|衣袖|垂坠|\b(?:drapery|folds)\b/iu, /衣[纹褶]|褶[纹皱裥]|皱褶|褶裙|裙褶|袖褶|布褶|衣料.{0,6}垂|袍褶/u],
  ["herd", /牛群|放牛|牧牛|牛羊|奶牛|黄牛|\b(?:cows?|cattle)\b/iu, /牛群|公牛|母牛|小牛|群牛|头牛|奶牛|黄牛|牧牛|放牛|卧牛|牛羊|牛犊|牛只|牛在|牛和/u],
  ["rider", /骑[乘马士手]|马背|\b(?:riders?|riding)\b/iu, /骑[乘马手士]|马背|跨坐.{0,5}马|乘马|坐骑|骑在/u],
  ["boat", /小船|渔船|舟船|船只|渡船|\bboats?\b/iu, /小舟|木船|船只|渔船|船帆|帆船|小船|轮船|渡船|船头/u],
  ["birds", /水鸟|飞鸟|鸟群|群鸟|\bbirds?\b/iu, /水鸟|飞鸟|鸟群|群鸟|鸟飞|飞雁|白鹭|鸥鸟|海鸥/u],
  ["steps", /楼梯|阶梯|石阶|台阶|\bstairs?\b/iu, /楼梯|阶梯|石阶|台阶|梯级|踏步/u],
  ["arch", /拱门|拱窗|拱形|\barch(?:es|ed)?\b/iu, /拱门|拱窗|拱形|门拱|拱廊|券门/u],
  ["stone-bridge", /石桥|\bstone bridges?\b/iu, /石桥|石拱桥|石砌.{0,4}桥/u],
  ["wooden-bridge", /木桥|\bwooden bridges?\b/iu, /木桥|木板桥|木制.{0,4}桥/u],
  ["bridge", /拱桥|石桥|木桥|桥梁|小桥|\bbridges?\b/iu, /石桥|拱桥|桥洞|桥拱|桥梁|小桥|木桥|桥面|桥身|桥横/u],
  ["reflection", /倒影|倒映|水中映|\breflections?\b/iu, /倒影|倒映|映入水|水中映|映在水|水面映/u],
  ["tree", /树木|树干|树林|树丛|大树|树枝|枝叶|\btrees?\b/iu, /树[木枝干冠林丛群影叶梢荫]|林木|松树|柳树|大树|小树|棵树|行树|枝叶|枯树/u],
  ["house", /屋子|房子|房屋|屋顶|建筑|房舍|\bhouses?\b/iu, /房屋|房子|屋顶|楼房|村舍|房舍|屋舍|建筑|小屋|房顶|民居/u],
  ["sky", /天空|夜空|云天|蓝天|\bsky\b/iu, /天空|夜空|云天|蓝天|天际|天色|天光/u],
  ["horizon", /地平线|天际线|海平线|\bhorizon\b/iu, /地平线|海平线|天际线|水天|天边|远方的?天际/u],
  ["rest", /歇息|歇着|坐着|躺卧|躺着|坐姿|坐下|\b(?:seated|resting|reclining)\b/iu, /坐[在着于姿]|端坐|坐下|席地|坐靠|坐到|围坐|倚坐|斜倚|静坐|坐像|躺|卧[于在姿]|睡眠|歇息/u],
  ["gesture", /奔跑|扭转|舞动|跳舞|动作幅度|运动感|\b(?:running|dancing)\b/iu, /奔跑|奔向|奔走|跳舞|舞蹈|起舞|跳跃|挥动|舞动|扭[动转身]|转身|跃起|扬起|抬臂|举起|高举/u],
  ["table", /桌边|桌面|桌上|餐桌|桌旁|\btable\b/iu, /桌[边子面旁上前布]|餐桌|书桌|圆桌|方桌/u],
  ["vessel", /瓷瓶|花瓶|瓶罐|陶罐|瓦罐|木桶|水桶|\b(?:jars?|vases?)\b/iu, /木桶|水桶|陶罐|瓦罐|花瓶|陶壶|瓷瓶|罐子|瓶罐/u],
  ["still-life", /静物|陈设|摆放的?物|物件|器物|\bstill life\b/iu, /静物|摆放|陈列|摆[有着在]|放置|并排|桌上|桌面|器皿|瓶罐|花瓶|物件|散放/u],
  ["music", /音乐|乐器|钢琴|小提琴|乐手|\bmusic\b/iu, /乐器|弹奏|演奏|小提琴|钢琴|竖琴|笛子|吹奏|弦乐|乐手|击鼓/u],
  ["moon", /月亮|月光|月夜|明月|\bmoon\b/iu, /月亮|月光|满月|明月|圆月|弯月|新月|月牙/u],
  ["rain", /雨天|下雨|雨中|雨景|\brain\b/iu, /雨[中天滴丝伞幕水]|打伞|撑伞|下雨/u],
];
const negative = /不要|不看|不想|不需要|避开|排除|没有|不含|不见|未见|似乎|疑似|看不[到清]|像.{1,18}一样|不确定|未能|不能|难以|无法|\b(?:no|not|don['’]t|cannot|without|avoid|exclude)\b/iu;

export function reviewedObservation(art: WebArtwork) {
  const review = art.visualEvidence;
  if (!review || art.visualEvidenceUnavailable || review.reviewer !== "local-image-review"
    || review.artworkId !== art.id || review.imagePath !== art.imageUrl || !/^sha256:[a-f0-9]{64}$/u.test(review.imageSha256)) return "";
  return review.observation.split(/[，。！？；,;.!?\n]/u).filter(t => !negative.test(t)).join("\n");
}

export function visualMotifs(query: string) {
  const terms = query.normalize("NFKC").split(/[，。！？；,;.!?\n]/u).filter(t => !negative.test(t)).join(" ");
  const asked = cues.filter(([, match]) => match.test(terms));
  return (art: WebArtwork): string[] => {
    if (!asked.length) return [];
    const text = reviewedObservation(art);
    return asked.flatMap(([key, match, visible]) => (visible ?? match).test(text) ? [key] : []);
  };
}
