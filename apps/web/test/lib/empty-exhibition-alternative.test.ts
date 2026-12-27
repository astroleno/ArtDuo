import assert from "node:assert/strict";
import test from "node:test";
import { emptyExhibitionAlternative } from "../../lib/empty-exhibition-alternative";
import { pictureRoute, savedPictureRoute } from "../../lib/picture-route";
import { withCurationVisualCorrections } from "../../lib/curation-visual-corrections";
import { loadWebReleaseCatalog } from "../../lib/release-catalog";
import { fallbackCurationIntent, eligibleCurationArtworks, materializeCurationSelection, selectForCurationStages } from "../../lib/semantic-selection";
import { matchesViewingIntent, parseViewingIntent } from "../../lib/viewing-intent";

const catalog = loadWebReleaseCatalog({ releaseVersion: "2026-11-19-open-gap-739" });

test("two separate scenes require an explicit choice, both endpoints and no dropped restrictions", () => {
  for (const query of ["I want a moonlit room", "我想看有月光的房间"]) {
    assert.deepEqual(emptyExhibitionAlternative(catalog, query), {
      kind: "separate-pictures", first: "室内", last: "月光", query: "先看室内，再看月光", eligible: 6, requested: 6,
    });
  }
  assert.deepEqual(emptyExhibitionAlternative(catalog, "我想看四幅同时有月亮和室内的画"), {
    kind: "separate-pictures", first: "月亮", last: "室内", query: "给我4幅，先看月亮，再看室内", eligible: 4, requested: 4,
  });
  for (const query of ["给我一幅有海浪和室内的画", "月亮和树林", "月亮和室内，不要有人", "不要月亮和室内",
    "只看莫奈的月亮和室内", "室内和月光的水彩画", "a moonlit room without people", "想看有月光的客厅和飞鸟",
    "我想看月光和室内，还要下雨", "给我三幅有海浪和不知名花朵的画"]) {
    assert.equal(emptyExhibitionAlternative(catalog, query), undefined, query);
  }
});

test("an opt-in split keeps a quiet request active for selection and shared links", () => {
  const query = "安静一点，先看室内，再看月光";
  for (const original of ["I want a quiet moonlit room", "a calm moonlit interior", "我想看安静的月光下的房间"]) {
    assert.equal(emptyExhibitionAlternative(catalog, original)?.query, query);
  }
  const picture = pictureRoute(query)!;
  assert.equal(picture.plan.wantsRelief, true);
  assert.equal(picture.plan.pace, "slow");
  assert.equal(parseViewingIntent(query).rest, true);
  const visual = withCurationVisualCorrections(catalog, true);
  const { assignments } = selectForCurationStages({ catalog: visual, query, plan: picture.plan, picture });
  assert.equal(assignments.length, 6);
  const replay = (order: typeof assignments) => materializeCurationSelection(visual, query, picture.plan,
    order, "test", 1, undefined, savedPictureRoute(query, 3));
  assert.doesNotThrow(() => replay(assignments));
  const battle = "met-771388";
  assert.ok(!assignments.some(item => item.artworkId === battle));
  assert.throws(() => replay([{ ...assignments[0]!, artworkId: battle }, ...assignments.slice(1)]));
  assert.equal(pictureRoute(query + "，不要有人"), undefined);
});

test("interior without people can explicitly switch to one supportable nearby subject", () => {
  assert.deepEqual(emptyExhibitionAlternative(catalog, "我想看画里的室内陈设，六件；不要有人。"),
    { kind: "unoccupied-still-life", query: "我想看画里的静物，六件；不要有人。", eligible: 9, requested: 6 });
  assert.deepEqual(emptyExhibitionAlternative(catalog, "想看室内画，不要有人和花"),
    { kind: "unoccupied-still-life", query: "想看静物，不要有人和花", eligible: 3, requested: 6 });
  assert.deepEqual(emptyExhibitionAlternative(catalog, "想看一幅室内画，不要有人和船"),
    { kind: "unoccupied-still-life", query: "想看一幅静物，不要有人和船", eligible: 9, requested: 1 });
});

test("the exact copper request stays empty and the opt-in request retains etching", () => {
  const original = "我想看六件铜版蚀刻";
  const alternative = "我想看六件版材未注明的蚀刻";
  assert.deepEqual(emptyExhibitionAlternative(catalog, original),
    { kind: "unrecorded-plate-etching", query: alternative, eligible: 58, requested: 6 });
  for (const [query, eligible] of [[original, 0], [alternative, 58], ["想看六件木版画", 14], ["想看六件石版画", 3]] as const) {
    const plan = fallbackCurationIntent(catalog, query);
    const pool = eligibleCurationArtworks(catalog, query, plan);
    assert.equal(pool.length, eligible, query);
    const selection = selectForCurationStages({ catalog, query, plan });
    assert.equal(selection.assignments.length, Math.min(eligible, 6), query);
    const eligibleIds = new Set(pool.map(work => work.id));
    assert.ok(selection.stagePools?.flat().every(choice => eligibleIds.has(choice.artworkId)), query);
    assert.ok(selection.assignments.every(choice => eligibleIds.has(choice.artworkId)), query);
  }
  for (const query of ["只看铜版蚀刻或石版画", "想看铜版蚀刻，不要蚀刻", "想看铜版蚀刻；不要钢版", "想看铜版蚀刻；不要干刻",
    "想看铜版蚀刻；画里有玻璃杯", "想看铜版蚀刻和石版画", "想看铜版蚀刻工人的画", "不要看铜版蚀刻", "想看铜版蚀刻的历史"])
    assert.equal(emptyExhibitionAlternative(catalog, query), undefined, query);
});

test("only museum medium that establishes etching without a recorded plate qualifies", () => {
  const intent = parseViewingIntent("版材未注明的蚀刻");
  const artwork = catalog.artworks[0]!;
  for (const medium of ["Etching", "Etching; ink on paper", "Etching, printed in brown ink", "Etching and drypoint; ink on paper"])
    assert.equal(matchesViewingIntent({ ...artwork, medium }, intent), true, medium);
  for (const medium of ["Copperplate etching", "Steel etching", "Etching on zinc", "Etching from a copper plate on paper",
    "Etching and steel engraving", "Etching; with unidentified support", "Photograph of an etching", "Possibly etching"])
    assert.equal(matchesViewingIntent({ ...artwork, medium }, intent), false, medium);
});

test("a restrictive, contradictory, or ambiguous empty request keeps its existing exits", () => {
  for (const query of [
    "想看室内木版画，不要有人。",
    "只看莫奈的室内画，不要有人",
    "想看室内或森林，不要有人",
    "想看室内，不要有人；不要静物",
    "想看室内画，不要有人和动物",
    "想看室内画，不要有人；必须戴帽子",
    "想看室内画，不要有人；必须有透明玻璃杯和花",
    "想看室内画，不要有人；画里有透明玻璃",
    "想看室内画，不要有人；画里要有透明玻璃",
    "想看室内陈设和透明玻璃杯，不要有人",
    "想看室内陈设与花及透明玻璃杯，不要有人",
    "想看透明玻璃杯和室内陈设，不要有人",
    "想看室内画，不要有人；里面摆着一只玻璃杯",
    "想看室内画，不要有人；前景摆着花和一只玻璃杯",
    "想看室内画，不要有人；蓝色玻璃杯",
    "想看室内画，不要有人；画面中得有透明玻璃杯",
    "想看室内画，不要有人；希望能看到玻璃杯",
    "想看室内画 有玻璃杯，不要有人",
    "想看摆着玻璃杯的室内画，不要有人",
    "想看室内画，不要有拿玻璃杯的人",
    "想看室内画，不要有人或透明玻璃杯",
    "想看室内画，不要有人和放在桌上的花",
    "我在室内加班，想看森林，不要有人",
    "只看《室内陈设》，不要有人",
  ]) assert.equal(emptyExhibitionAlternative(catalog, query), undefined, query);
});
