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
