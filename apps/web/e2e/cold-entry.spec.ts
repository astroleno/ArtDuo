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

test("an early viewing wish survives delayed scripts, hydration and blur", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/*.js*", async route => {
    await gate;
    await route.continue();
  });
  const input = page.locator("#experience-query");
  const gallery = page.getByRole("button", { name:"我的长廊" });
  const wish = "从月光走到热闹的人群";
  try {
    await page.goto("/", { waitUntil:"commit" });
    await expect(gallery).toBeDisabled();
    await input.fill(wish);
    await expect(input).toHaveValue(wish);
  } finally {
    release();
  }
  await expect(gallery).toBeEnabled({timeout:30_000});
  await input.blur();
  await expect(input).toHaveValue(wish);
  await page.route("**/gallery/local/immersive?*", route => {
    const url = new URL(route.request().url());
    url.searchParams.set("recipeVersion", "experience-v1");
    return route.continue({url:url.href});
  });
  await page.locator(".experience-enter").click();
  await expect(page.getByRole("button",{ name:"进入展厅" })).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get("query")).toBe(wish);
});

for (const saveData of [false, true]) {
  test(`preface requests only the next artwork in advance (saveData=${saveData})`, async ({page}) => {
    await page.addInitScript(saveData => {
      Object.defineProperty(navigator,"connection",{ configurable:true, value:{saveData,effectiveType:"4g"} });
    },saveData);
    const previews = new Set<string>();
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.pathname.includes("/artduo-artwork/") && url.searchParams.has("previewVersion")) previews.add(url.pathname);
    });
    await page.goto("/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=preface&query=quiet");
    await expect(page.getByRole("button",{name:"进入展厅"})).toBeEnabled();
    if (!saveData) await expect.poll(() => previews.size).toBe(2);
    await page.waitForTimeout(750);
    expect(previews.size).toBe(saveData ? 1 : 2);
  });
}

test("an early viewing wish warms only static scripts before submission", async ({ page }) => {
  const requests: string[] = [];
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value:{ saveData:false, effectiveType:"4g" } });
  });
  const response = await page.goto("/");
  // Next can remove its bootstrap tags during hydration.
  const built = /static\/chunks\/app\/page-[a-f0-9]+\.js/.test(await response!.text());
  test.skip(!built, "Only production builds publish hashed route bundles");
  await expect(page.getByRole("button", { name:"我的长廊" })).toBeEnabled();
  page.on("request", request => requests.push(request.url()));
  await page.locator("#experience-query").focus();
  await expect.poll(() => requests.some(url => /\/immersive\/page-[a-f0-9]+\.js/.test(url))).toBe(true);
  await page.locator("#experience-query").fill("quiet");
  expect(requests.filter(url => url.includes("quiet") || /\/gallery\/local|\/api\/curat/.test(url))).toEqual([]);
});

test("a late gallery wall does not hold up the third painting", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value:{ saveData:false, effectiveType:"4g" } });
  });
  let release!: () => void;
  let delayed = false;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/artduo-gallery/lighting/**", async route => {
    delayed = true;
    await gate;
    await route.continue();
  });
  const previews = new Set<string>();
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname.includes("/artduo-artwork/") && url.searchParams.has("previewVersion")) previews.add(url.pathname);
  });
  try {
    await page.goto("/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=preface&query=quiet",
      { waitUntil: "domcontentloaded" });
    await expect.poll(() => delayed).toBe(true);
    await page.getByRole("button", { name:"进入展厅" }).click();
    await expect.poll(() => previews.size, { timeout: 15_000 }).toBe(3);
    await expect(page.getByRole("button", { name:/第 1 件/ })).toBeVisible();
  } finally {
    release();
  }
});
