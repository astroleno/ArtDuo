import test from "node:test";
import assert from "node:assert/strict";
import { loadWebReleaseCatalog } from "../../lib/release-catalog";
import { fallbackCurationIntent, selectForCurationStages } from "../../lib/semantic-selection";
import { preferLighterSubjects, seriousSubject } from "../../lib/subject-weight";
import { parseViewingIntent } from "../../lib/viewing-intent";

test("a lively opening need not be a scene of peril, but explicit requests and small pools take precedence", () => {
  const catalog = loadWebReleaseCatalog({ releaseVersion: "2026-11-19-open-gap-739" });
  const work = catalog.artworkById.get("rijksmuseum-200108748")!;
  assert.ok(seriousSubject(work));
  const query = "刚开完一场吵闹的会，脑子还在转。给我六幅画，从有动势的画出发，最后停在安静的画面。";
  const plan = fallbackCurationIntent(catalog, query);
  const pool = [work, ...catalog.artworks.filter(item => !seriousSubject(item)).slice(0, 6)];
  const prefer = (q: string) => preferLighterSubjects(pool, q, plan, parseViewingIntent(q));
  assert.ok(!prefer(query).includes(work));
  assert.ok(prefer("想从圣经献祭场景慢慢静下来").includes(work));
  assert.ok(prefer("想看《The Sacrifice of Abraham》，然后静下来").includes(work));
  assert.ok(preferLighterSubjects([work], query, plan, parseViewingIntent(query)).includes(work));
  const selected = selectForCurationStages({ catalog, query, plan });
  assert.equal(selected.assignments.length, 6);
  assert.ok(selected.stagePools!.flat().every(x => !seriousSubject(catalog.artworkById.get(x.artworkId)!)));
});
