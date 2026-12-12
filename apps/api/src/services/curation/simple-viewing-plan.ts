import { parseCurationIntentPlan, type CurationIntentPlan } from "@artduo/contracts";

// Only entire, unqualified requests qualify. Leave extra subjects, counts,
// boundaries, negations and ambiguous directions to full intent planning.
const tired = /^(?:今天|这几天|最近|现在|此刻)?(?:我)?(?:也?没(?:有)?发生什么(?:事)?|刚下班|忙了一天|下班了)?(?:我)?(?:只是|就是|感觉|觉得|真的)?(?:有点儿?|有些|很|好|太|挺|特别|非常)?(?:累|疲惫|疲倦|疲劳|累坏)(?:了|啊|呀|呢)?$/u;
const quiet = /^(?:我|今天|现在|此刻)?(?:我)?(?:想|只想|想要)(?:静一静|安静一会儿?|静一会儿?|休息一下|缓口气|放松一下|看(?:一些|几幅|点)?安静的画)$/u;
const joy = /^(?:今天|现在|此刻)?(?:我)?(?:心情)?(?:真的|很|好|挺|特别|非常)?(?:开心|高兴|快乐|愉快)(?:啊|呀|呢)?$/u;

export function simpleViewingPlan(query: string): CurationIntentPlan | undefined {
  if (query.length > 40) return;
  const text = query.replace(/[，,。！!、\s]/gu, "");
  // Recognize the starting point and the explicit destination separately.
  // A feeling alone never implies the visitor wants to reverse it.
  const direction = text.match(/^(.+?)(?:我)?(?:想要?|希望)(?:(?:慢慢|逐渐)(静下来|安静下来|放松下来|恢复活力|打起精神|振作起来)|继续(庆祝|开心下去))$/u);
  const start = direction?.[1] ?? text;
  const happy = joy.test(start);
  const weary = tired.test(start);
  const busy = /^(?:今天)?(?:我)?(?:刚开完会|刚忙完|刚下班|忙了一天)$/u.test(start);
  if (direction) {
    if (!weary && !happy && !busy || direction[3] && !happy) return;
  } else if (!weary && !happy && !quiet.test(text)) return;
  const rising = !!direction?.[2] && /恢复活力|打起精神|振作起来/u.test(direction[2]);
  const bright = direction ? rising || !!direction[3] : happy;
  const stages = rising && !happy ? [
    ["从一点暖色开始", "still life soft light quiet warm color accent", ["quiet", "gentle"], .24, .12, .24, .7],
    ["走到风里", "sunlit landscape fresh air trees moving breezy brushwork", ["breezy", "bright"], .46, .15, .46, .45],
    ["让颜色跳起来", "vibrant colors energetic movement rhythmic gestures daylight", ["bright", "animated"], .72, .19, .52, .35],
  ] as const : bright ? [
    ["迎着光", "sunlit outdoor paintings warm bright color accents", ["joy", "bright"], .66, .2, .3, .4],
    ["看向人群", "festive gathering dancing gestures lively rhythmic brushwork", ["animated", "joy"], .78, .24, .5, .45],
    ["留在亮处", "sunny vibrant colors lively movement sparkling light", ["bright", "animated"], .78, .18, .5, .35],
  ] as const : direction && !weary ? [
    ["顺着光走", "daylight gentle movement people walking warm colors", ["breezy", "bright"], .57, .2, .36, .42],
    ["让视野打开", "open landscape even evening light long horizon", ["breezy", "calm"], .36, .15, .44, .42],
    ["水面静下来", "still water soft reflections quiet muted spacious landscape", ["quiet", "calm"], .16, .08, .32, .48],
  ] as const : [
    ["在近处看", "quiet still life or interior soft light simple shapes", ["quiet", "gentle"], .27, .15, .25, .68],
    ["看向远处", "landscape open soft daylight easy horizontal rhythms", ["breezy", "calm"], .23, .12, .48, .45],
    ["停在微光里", "still water quiet landscape muted light spacious horizontal composition", ["calm", "held"], .17, .08, .36, .48],
  ] as const;
  return parseCurationIntentPlan({
    schemaVersion: 1, artworkCount: 6, wantsRelief: !bright, pace: bright ? "active" : "slow",
    currentFeeling: direction ? start : weary || bright ? query.trim() : "未陈述情绪",
    desiredExperience: rising ? "从柔和的暖色慢慢走到更有动感的画面"
      : direction && !bright ? "让动势逐渐放缓，最后在安静的画面里多停一会儿"
      : bright ? "在不同画面里延续轻快明亮的节奏" : "从近处的细节看向远处，让画面清简、舒展，不催促情绪变化",
    stages: stages.map(([label, search, signals, arousal, tension, wonder, intimacy], index) => ({
      label, query: search, role: ["threshold", "turn", "afterglow"][index],
      signals, arousal, tension, wonder, intimacy, valence: bright ? .8 : .56,
      transitionIntent: index === 2 ? "hold" : bright ? "push" : "drift",
    })),
  });
}
