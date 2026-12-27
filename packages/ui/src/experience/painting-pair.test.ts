import test from "node:test";
import assert from "node:assert/strict";
import { paintingComparison, paintingInvitation, paintingPair } from "./painting-pair";

test("compare only the current neighbours, preferring a specific shared fact", () => {
  const left = { artwork: { id: "left" }, visibleSubjects: ["water", "boats"] as ("water" | "boats")[],
    appearance: { meanLightness: .6, chroma: .1 } };
  const right = { ...left, artwork: { id: "right" }, appearance: { meanLightness: .3, chroma: .2 } };
  assert.match(paintingPair(left, right)!, /船只.*整体更暗/u);
  assert.match(paintingPair(right, left)!, /船只.*整体更亮/u);
  assert.doesNotMatch(paintingPair({ ...left, visibleSubjects: ["water"] }, right)!, /船只/u);
  assert.equal(paintingPair(left, left), undefined);
  assert.equal(paintingPair({ artwork: { id: "other" } }, right), undefined);
  assert.equal(paintingPair({ ...right, artwork: left.artwork, visibleSubjects: undefined }, right), undefined);
  assert.match(paintingPair({ artwork: left.artwork, spatialFraming: "open" }, { artwork: right.artwork, spatialFraming: "enclosed" })!, /远处/u);
});

test("pair captions follow the visitor's actual direction and use both bound details", () => {
  const work = (id: string, label: string, detail: string) => ({ artwork: { id },
    visibleSubjects: ["water" as const], comparison: { details: { water: detail }, focus: { label, detail } } });
  const wave = work("one", "海浪", "白色浪花沿沙滩铺开");
  const moon = work("two", "月光", "圆月悬在蓝灰天空中");
  assert.match(paintingInvitation([wave, moon])!, /海浪.*月光/u);
  assert.match(paintingInvitation([moon, wave])!, /月光.*海浪/u);
  assert.match(paintingInvitation([moon])!, /月光/u);
  assert.equal(paintingInvitation([wave, { artwork: { id: "other" } }]), undefined);
  assert.equal(paintingInvitation([wave, moon, work("three", "海浪", "白浪重重")]), undefined);
  assert.match(paintingInvitation([work("a", "树影", "远岸树影朦胧"), work("b", "树影", "水面映着树影")])!, /树影最深/u);
  const pair = paintingComparison(wave, moon)!;
  assert.equal(pair.left, wave.comparison.focus.detail);
  assert.equal(pair.right, moon.comparison.focus.detail);
  assert.match(pair.question, /^从海浪到月光/u);
  const reverse = paintingComparison(moon, wave)!;
  assert.equal(reverse.left, pair.right);
  assert.match(reverse.question, /^从月光到海浪/u);
  const room = work("room", "室内", "房间一侧的窗户");
  assert.match(paintingInvitation([room, moon])!, /从室内到月光.*光从哪里来/u);
  assert.match(paintingInvitation([moon, room])!, /从月光到室内.*光从哪里来/u);
  assert.match(paintingComparison(moon, room)!.question, /沿着光/u);
  const crest = work("crest", "海浪", "巨浪向细长船只卷起");
  const rows = work("rows", "海浪", "前景多层白色浪花与浅色沙滩");
  assert.match(paintingComparison(crest, rows)!.question, /上一幅浪头卷起.*这一幅浪花分成几层/u);
  assert.match(paintingComparison(rows, crest)!.question, /上一幅浪花分成几层.*这一幅浪头卷起/u);
  assert.doesNotMatch(paintingComparison(rows, wave)!.question, /卷起/u);
  assert.doesNotMatch(paintingComparison(rows, work("flat", "海浪", "浪花没有卷起"))!.question, /卷起/u);
  assert.equal(paintingComparison(wave, wave), undefined);
  assert.equal(paintingComparison(wave, { artwork: { id: "unknown" } })?.left, undefined);
  assert.equal(paintingComparison(wave, { ...wave, artwork: moon.artwork })?.left, undefined);
});
