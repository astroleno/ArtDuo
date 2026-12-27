import { expect, test } from "@playwright/test";

const shortLink = "/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=walk&query=quiet";

test("the short legacy link pins its location without loading the same exhibition twice", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const visits: string[] = [];
  page.on("request", request => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) visits.push(request.url());
  });
  await page.goto(shortLink, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/releaseVersion=.+&recipeVersion=experience-v1&phase=walk&artworkId=artic-16568/, { timeout: 45_000 });
  await expect(page.getByTestId("experience-room")).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 45_000 });
  expect(visits).toHaveLength(1);
  await page.getByRole("button", { name: "下一件作品" }).click();
  await expect(page).toHaveURL(/artworkId=smk-KMS1685/);
  expect(visits).toHaveLength(1);
});

test("legacy links still resolve to a versioned address without client JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(shortLink, { waitUntil: "commit" });
    await expect(page).toHaveURL(/releaseVersion=.+&recipeVersion=experience-v1&phase=walk&artworkId=artic-16568/, { timeout: 45_000 });
    await expect(page.locator("button.experience-plaque-heading")).toContainText("Water Lilies", { timeout: 45_000 });
  } finally { await context.close(); }
});
