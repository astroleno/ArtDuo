import assert from "node:assert/strict";
import { test } from "node:test";
import { generateCurationIntent, requestedArtworkCount } from "../../src/services/curation/intent-planner";
import { readChatSse, type ChatStream } from "../../src/services/curation/chat-provider";

function response(chunks: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(new ReadableStream({ start(controller) { for (const chunk of chunks) controller.enqueue(encoder.encode(chunk)); controller.close(); } }), { headers: { "content-type": "text/event-stream" } });
}
test("provider SSE survives frame boundaries and rejects missing termination and truncated generation", async () => {
  const pieces: string[] = [];
  for await (const part of readChatSse(response(['data: {"choices":[{"delta":{"content":"先停"}}]}\r', '\n\r\n', 'data: {"choices":[{"delta":{"content":"一会"}}]}\n\ndata: [DONE]\n\n']))) pieces.push(part);
  assert.equal(pieces.join(""), "先停一会");
  for (const text of ['data: {"choices":[{"delta":{"content":"partial"}}]}\n\n', 'data: {"choices":[{"finish_reason":"length"}]}\n\ndata: [DONE]\n\n']) {
    await assert.rejects(async () => { for await (const _ of readChatSse(response([text]))) { /* drain */ } });
  }
});

test("English word counts are explicit, including when the visitor declines another count", () => {
  assert.equal(requestedArtworkCount("Give me two paintings of water, but no boats, people, or flowers."), 2);
  assert.equal(requestedArtworkCount("Not three paintings, give me one artwork."), 1);
  assert.equal(requestedArtworkCount("Show me twelve works."), 12);
  assert.equal(requestedArtworkCount("两幅画，穿插一件雕塑"), 2);
  assert.equal(requestedArtworkCount("两幅画，穿插一件雕塑", {legacySculptureCount:true}), 1);
  assert.equal(requestedArtworkCount("想看一件人物雕像"), undefined);
});
test("intent planning validates provider output and honors explicit artwork counts", async () => {
  const common = { label: "停留", query: "quiet restful paintings", signals: ["quiet"], valence: 0.5, arousal: 0.2, tension: 0.1, wonder: 0.3, intimacy: 0.6, transitionIntent: "hold" };
  const plan = { schemaVersion: 1, currentFeeling: "疲惫", desiredExperience: "缓口气", wantsRelief: true, pace: "slow", artworkCount: 12,
    stages: [ { ...common, role: "threshold" }, { ...common, role: "turn" }, { ...common, role: "afterglow" } ] };
  const stream: ChatStream = async function* (messages) { assert.match(messages[1].content, /user_request=/); yield JSON.stringify(plan); };
  assert.equal((await generateCurationIntent("最近在硬撑", stream)).artworkCount, 7);
  assert.equal((await generateCurationIntent("我想看3幅安静的画", stream)).artworkCount, 3);
  await assert.rejects(generateCurationIntent("休息一下", async function* () { yield '{"stages":[]}'; }));
});
test("an explicit color-only comparison keeps arousal neutral without changing counts or stage queries", async () => {
  const stages = [0.7, 0.5, 0.75].map((arousal, index) => ({
    role: ["threshold", "turn", "afterglow"][index], label: "比较画面", query: "visible differences in warm and cool colors",
    signals: ["color"], arousal, valence: .5, tension: .3, wonder: .4, intimacy: .5, transitionIntent: "hold",
  }));
  const answer = { schemaVersion: 1, currentFeeling: "开心", desiredExperience: "比较冷暖", wantsRelief: true, pace: "medium",
    artworkCount: 6, stages };
  const stream: ChatStream = async function* () { yield JSON.stringify(answer); };
  const plan = await generateCurationIntent("今天我很开心。想看六幅画，只比较画面里的颜色、冷暖和明暗。", stream);
  assert.equal(plan.currentFeeling, "开心");
  assert.equal(plan.artworkCount, 6);
  assert.equal(plan.wantsRelief, false);
  assert.deepEqual(plan.stages.map(s => s.arousal), [.5, .5, .5]);
  assert.deepEqual(plan.stages.map(s => s.query), stages.map(s => s.query));
  for (const query of ["今天很开心，想继续庆祝", "只看《颜色的故事》", "看明亮的画，比较颜色，然后慢慢静下来"]) {
    assert.deepEqual((await generateCurationIntent(query, stream)).stages.map(s => s.arousal), [.7, .5, .75]);
  }
});

test("one explicitly named work stays one without needing a numeric instruction", () => {
  assert.equal(requestedArtworkCount("只看《Paris Street; Rainy Day》，不需要情绪引导。"), 1);
  assert.equal(requestedArtworkCount("只看《A》和《B》。"), 2);
  assert.equal(requestedArtworkCount("给我三幅画，排除《A》。"), 3);
});

test("a terminal usage-only frame records measured input, output and explicit zero hits without emitting text", async () => {
  const usage: unknown[] = [], text: string[] = [];
  for await (const part of readChatSse(response([
    'data: {"choices":[{"delta":{"content":"画"}}]}\n\n',
    'data: {"choices":[],"usage":{"prompt_tokens":123,"completion_tokens":12,"prompt_cache_hit_tokens":0}}\n\n',
    'data: [DONE]\n\n',
  ]), value => usage.push(value))) text.push(part);
  assert.deepEqual(text, ["画"]);
  assert.deepEqual(usage, [{ inputTokens: 123, outputTokens: 12, cachedInputTokens: 0 }]);
});

test("the compact route carries movement independently of tension and still validates stage bounds", async () => {
  const stages = ["threshold", "turn", "afterglow"].map(role =>
    ["看向远处", role, "trees swaying", ["breezy"], 0.6, 0.8, 0.1, 0.3, 0.4, "hold"]);
  const stream: ChatStream = async function* () {
    yield JSON.stringify({ schemaVersion: 1, currentFeeling: "开心", desiredExperience: "看树梢", wantsRelief: false, pace: "medium", artworkCount: 6, stages });
  };
  const { stages: [first] } = await generateCurationIntent("今天很开心", stream);
  assert.equal(first.arousal, .8); assert.equal(first.tension, .1);
  stages[0][6] = 3;
  await assert.rejects(generateCurationIntent("今天很开心", stream));
  stages[0].pop();
  await assert.rejects(generateCurationIntent("今天很开心", stream));
});

import { simpleViewingPlan } from "../../src/services/curation/simple-viewing-plan";

test("only standalone wishes can bypass remote planning, with no forced change of mood", () => {
  for (const query of ["今天也没发生什么，就是有点累。", "我很疲惫", "想静一静"]) {
    const plan = simpleViewingPlan(query)!;
    assert.equal(plan.wantsRelief, true);
    assert.ok(plan.stages.every(stage => stage.tension < .2));
  }
  const happy = simpleViewingPlan("今天我很开心！")!;
  assert.ok(happy.stages.at(-1)!.arousal >= happy.stages[0].arousal);
  for (const query of ["我不累", "有点累，想热闹起来", "只想看两幅画", "今天很开心，想静一静", "我很累吗？", "想看安静的画，不要人物", "看《开心》"]) {
    assert.equal(simpleViewingPlan(query), undefined);
  }
});

test("explicit gradual wishes set a direction without discarding qualifications", () => {
  for (const [query, sign] of [
    ["今天有点累，想慢慢恢复活力。", 1],
    ["刚开完会，想慢慢静下来", -1],
    ["今天很开心，我想逐渐放松下来", -1],
    ["我刚下班，想慢慢打起精神", 1],
  ] as const) {
    const plan = simpleViewingPlan(query)!;
    assert.equal(plan.currentFeeling, query.split("，")[0]);
    assert.equal(plan.wantsRelief, sign < 0);
    assert.ok(plan.stages.slice(1).every((stage, i) => sign * (stage.arousal - plan.stages[i]!.arousal) > .1));
  }
  assert.equal(simpleViewingPlan("今天很开心，想继续庆祝")!.wantsRelief, false);
  for (const q of ["我很累，不想慢慢恢复活力", "有点累，想慢慢静下来，不要人", "刚开完会想慢慢静下来，两幅", "开心，想慢慢静下来？", "我想慢慢振作起来"]) {
    assert.equal(simpleViewingPlan(q), undefined);
  }
});
