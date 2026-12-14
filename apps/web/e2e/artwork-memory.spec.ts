import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) {
  test(`choose, save and revisit a middle artwork at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=preface&query=quiet");
    await page.getByRole("button", { name: "进入展厅" }).click();
    const index = page.getByRole("button", { name: /查看本场作品/ });
    await index.click();
    const route = page.getByRole("dialog", { name: "本场作品" });
    await route.locator(".artduo-artwork-strip button").nth(1).click();
    const id = new URL(page.url()).searchParams.get("artworkId");
    await page.getByRole("button", { name: /读展签/ }).click();
    await expect(page.getByRole("button", { name: /返回画作/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(index).toBeVisible();
    await index.click();
    await route.locator(".artduo-artwork-strip button").last().click();
    await page.getByRole("button", { name: /看完了/ }).click();
    await page.locator(".artduo-memory-composer .artduo-artwork-strip button").nth(1).click();
    await page.getByLabel("写给此刻的自己").fill("此刻的留念");
    await page.getByRole("button", { name: "留在我的长廊" }).click();
    await expect(page.getByText("已保存，可从入口打开我的长廊。")).toBeVisible();
    await page.goto("/");
    await page.reload();
    await page.getByRole("button", { name: "我的长廊" }).click();
    await expect(page.getByText("此刻的留念")).toBeVisible();
    const link = page.getByRole("link", { name: "回到这幅作品" });
    expect(new URL((await link.getAttribute("href"))!, page.url()).searchParams.get("artworkId")).toBe(id);
    await link.click();
    await expect(index).toHaveAccessibleName(/第 2 件/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(errors).toEqual([]);
  });
}

test("touch navigation remains usable after pausing and a draft never submits the private note", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    await page.goto("/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=preface&query=quiet");
    await page.getByRole("button", { name: "进入展厅" }).tap();
    await expect(page.getByTestId("experience-shell")).toHaveAttribute("data-chrome-visible", "false", { timeout: 12000 });
    await page.getByRole("button", { name: "下一件作品" }).tap();
    await page.getByRole("button", { name: /查看本场作品/ }).tap();
    await page.getByRole("dialog", { name: "本场作品" }).locator(".artduo-artwork-strip button").last().tap();
    await page.getByRole("button", { name: /看完了/ }).tap();
    await page.locator(".artduo-memory-composer .artduo-artwork-strip button").nth(1).tap();
    await page.getByLabel("写给此刻的自己").fill("私人的笔记");
    await page.getByRole("button", { name: "留在我的长廊" }).tap();
    await page.getByRole("link", { name: "打开我的长廊" }).tap();
    await expect(page.getByText("私人的笔记")).toBeVisible();
    await page.getByRole("button", { name: /从这幅画再出发/ }).tap();
    const draft = page.locator("#experience-query");
    await expect(draft).toHaveValue(/再看几幅/);
    expect(await draft.inputValue()).not.toContain("私人的笔记");
    expect(page.url()).not.toContain("query=");
  } finally { await context.close(); }
});

test("server-rendered memory controls do not accept a choice before the browser is ready", async ({ page }) => {
  await page.goto("/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=closing&query=quiet");
  const composer = page.locator(".artduo-memory-composer");
  await expect(composer).toHaveAttribute("aria-busy", "false");
  await page.route("**/*.js*", route => route.abort());
  await page.reload({waitUntil: "domcontentloaded"});
  await expect(composer).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("button", { name: "留在我的长廊" })).toBeDisabled();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "我的长廊" })).toBeDisabled();
});

test("closing notes stay with the selected artwork across edits and revisits", async ({ page }) => {
  await page.goto("/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=closing&query=quiet");
  const choices = page.locator(".artduo-memory-composer .artduo-artwork-strip button");
  const note = page.getByLabel("写给此刻的自己");
  const save = page.getByRole("button", { name: "留在我的长廊" });
  await choices.first().click();
  await note.fill("第一件的留念");
  await save.click();
  await choices.nth(1).click();
  await expect(note).toHaveValue("quiet");
  await note.fill("第二件的留念");
  await save.click();
  await choices.first().click();
  await expect(note).toHaveValue("第一件的留念");
  await note.fill("");
  await choices.nth(1).click();
  await expect(note).toHaveValue("第二件的留念");
  await choices.first().click();
  await expect(note).toHaveValue("");
  await page.reload();
  await choices.nth(1).click();
  await expect(note).toHaveValue("第二件的留念");
  await choices.first().click();
  await expect(note).toHaveValue("第一件的留念");
});
