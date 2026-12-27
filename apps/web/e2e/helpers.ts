import type { Page, Route } from "@playwright/test";

export async function gotoApp(page: Page, url: string) {
  await page.goto(url, { waitUntil: "networkidle" });
}

/** Exercise the client contract without depending on a live explanation provider. */
export async function fulfillArtworkExplanation(route: Route, title: string) {
  const input = route.request().postDataJSON();
  const artworkId = new URL(route.request().url()).pathname.split("/").at(-2)!;
  await route.fulfill({ json: { artworkId, releaseVersion: input.releaseVersion, status: "ready", cacheKey: "browser-fixture", updatedAt: "2026-10-20T00:00:00.000Z",
    content: { title, shortText: "根据馆藏资料整理的作品介绍。", detailText: "这段讲解只使用这件作品已有的馆藏资料，保留作品与本次观看方向之间的联系。", generatedAt: "2026-10-20T00:00:00.000Z",
      evidence: { grounding: { userText: input.query, artwork: { id: artworkId, title }, releaseVersion: input.releaseVersion, matchedTokens: input.matchedTokens, retrievalScore: input.retrievalScore,
        sourceVersions: { corpusVersion: input.releaseVersion, backgroundCatalogVersion: input.releaseVersion, contractsVersion: "fixture" } },
        citations: [{ kind: "artwork", sourceId: artworkId, label: title, url: "https://example.test/artwork" }] } } } });
}
