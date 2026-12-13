import type { SculptureBridgeTheme } from "@artduo/ui";
import type { WebArtwork } from "./release-catalog";

const THEME_EVIDENCE: Record<SculptureBridgeTheme, RegExp> = {
  gaze: /正面[像肖]|侧面[像肖]|半身[像肖]|头像|面部特写|直视|目视前方|面向观者|肖像|\b(?:bust|profile|profile portrait|portrait bust)\b/iu,
  body: /躯干|身体[侧扭]|肩背|手臂|赤足|上身[倾向]|肌肉|\b(?:torso|shoulders|barefoot)\b/iu,
  gesture: /挥动|疾驰|奔跑|跃起|舞蹈|起舞|抬臂|旋转|跨步|奔向|\b(?:leaping|dancing|running)\b/iu,
  thought: /沉思|托腮|低头|垂首|俯首|低垂|独坐|手托|低头阅读|\b(?:pensive|head bowed)\b/iu,
  society: /人群|众人|群像|人们|多人|集市|游行|街道上|\b(?:crowd|gathering)\b/iu,
  power: /王冠|权杖|宝座|君王|盔甲|铠甲|军服|仪仗|骑士|\b(?:throne|regalia|armou?r)\b/iu,
  light: /晨光|夕阳|日光|阳光|光束|斜射|逆光|光晕|霞光|\b(?:sunlight|sunrise|sunset)\b/iu,
  rest: /安睡|睡眠|熟睡|卧[于姿]|斜倚|躺在|倚靠|休息|枕着|\b(?:asleep|reclining)\b/iu,
  intimacy: /拥抱|相拥|牵手|怀抱|抱着|相依|依偎|母子|情侣|\b(?:embrace|cradling)\b/iu,
  making: /作画|画架|画笔|书写|写字|调色板|画室|雕刻工具|\b(?:easel|palette|writing)\b/iu,
  dialogue: /交谈|对谈|相对而坐|对坐|对话|围坐|谈话|\b(?:conversation|talking)\b/iu,
  music: /键盘乐器|弦乐器|管乐器|手鼓|持鼓|击鼓|弹奏|吹奏|(?:乐师|乐手)[^。；]{0,35}演奏|小提琴|钢琴|笛子|竖琴|\b(?:keyboard instruments?|stringed instruments?|violins?|pianos?|harps?|flutes?|trumpets?|drums?)\b/iu,
  drapery: /衣纹|衣褶|裙褶|袖褶|褶领|褶裙|褶皱|头巾.{0,6}垂|(?:衣服|衣袍|长袍|披风|衣袖|布料)[^，。；]{0,8}褶皱|\b(?:drapery|fabric folds?|cloth folds?|folds? (?:of|in) (?:the )?(?:fabric|cloth|robe|dress|garment))\b/iu,
};
const UNCERTAIN = /未见|不见|未看到|未发现|未画出|未描绘|并无|没有|不含|并非|不是|(?:画面|画中|图中|其中)无|(?:^|[，,\s])无|看不清|看不出|形似|仿佛|可能|疑似|似乎|(?:不|无法|未能|难以|不好)(?:可靠|清楚|准确)?(?:确认|辨认|判断|确定)|\b(?:no|not|without|cannot|can['’]t|unclear|unconfirmed|perhaps|possibly|appears? to)\b/iu;

/** Only observations already verified against the delivered artwork can open the side hall. */
export function sculptureBridgeThemes(artwork: WebArtwork): SculptureBridgeTheme[] {
  const review = artwork.visualEvidence;
  if (!review || artwork.visualEvidenceUnavailable || review.reviewer !== "local-image-review"
    || review.artworkId !== artwork.id || review.imagePath !== artwork.imageUrl || !/^sha256:[a-f0-9]{64}$/u.test(review.imageSha256)) return [];
  const observations = review.observation.split(/[。；;.!?]/u).filter(sentence => !UNCERTAIN.test(sentence));
  return (Object.keys(THEME_EVIDENCE) as SculptureBridgeTheme[]).filter(theme =>
    observations.some(sentence => THEME_EVIDENCE[theme].test(sentence)));
}
