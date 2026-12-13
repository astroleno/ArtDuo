import { expect, test } from "@playwright/test";

test("a cold gallery navigation starts both first images before the preface script arrives", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const pictures: string[] = [];
  let waiting = false;
  let release!: () => void;
  const stalled = new Promise<void>(resolve => { release = resolve; });
  // Keep the real client navigation, but use the local recipe without a model request.
  await page.route("**/gallery/local/immersive?*", route => {
    const url = new URL(route.request().url());
    url.searchParams.set("recipeVersion", "experience-v1");
    return route.continue({ url: url.href });
  });
  await page.route(/\/immersive\/page(?:-[\da-f]+)?\.js(?:\?|$)/, async route => {
    waiting = true;
    await stalled;
    await route.continue();
  });
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (request.resourceType() === "image" && /\/artduo-(artwork|gallery\/lighting)\//.test(path)) pictures.push(path);
  });
  try {
    await page.goto("/");
    await page.locator("#experience-query").fill("quiet");
    await page.locator("#experience-query").press("Enter");
    await expect.poll(() => waiting, { timeout: 45_000 }).toBe(true);
    await expect.poll(() => pictures.length).toBe(2);
    expect(pictures.some(path => path.includes("/artduo-artwork/"))).toBe(true);
    expect(pictures.some(path => path.endsWith("-960.webp"))).toBe(true);
  } finally {
    release();
  }
  await expect(page.getByRole("button", { name: "进入展厅" })).toBeVisible();
  // Route interception disables HTTP caching. The mounted image may request
  // the same file again, but it must not switch to another wall resolution.
  expect(new Set(pictures).size).toBe(2);
  await expect(page.locator('link[rel=preload][as=image][imagesrcset*="artduo-gallery"]')).toHaveCount(1);
});
