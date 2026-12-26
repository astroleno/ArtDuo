import { expect, test } from "@playwright/test";

const walk = "/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=preface&query=quiet";
for (const width of [390, 1440]) {
  test("compare with the preceding work without leaving the current painting at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(walk, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "进入展厅" }).click();
    const room = page.getByTestId("experience-room");
    const label = page.locator("button.experience-plaque-heading");
    await expect(room).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 30_000 });
    const title = await label.locator("strong").innerText();
    await page.mouse.move(26, 90);
    await label.click();
    const reader = page.locator("dialog.experience-reading-layer");
    await expect(reader).toBeVisible();
    await expect(reader.locator(".experience-pair")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(reader).toBeHidden();
    await page.getByRole("button", { name: "下一件作品" }).click();
    await expect(page.getByRole("button", { name: /第 2 件/ })).toBeVisible();
    await expect(room).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 30_000 });
    const current = await label.locator("strong").innerText();
    await page.mouse.move(26, 90);
    await label.click();
    const compare = reader.getByRole("button", { name: "与上一幅对照" });
    await expect(compare).toHaveAttribute("aria-expanded", "false");
    await expect(reader.locator(".experience-pair img")).toHaveCount(0);
    await compare.focus();
    await page.keyboard.press("Enter");
    await expect(compare).toHaveAttribute("aria-expanded", "true");
    await expect(reader.locator(".experience-pair figcaption")).toContainText(title);
    await expect(reader.locator(".experience-pair p")).not.toBeEmpty();
    await expect.poll(() => reader.locator(".experience-pair img").evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    const body = reader.locator(".experience-reading-body");
    expect(await body.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await reader.locator(".experience-pair").scrollIntoViewIfNeeded();
    if (process.env.ARTDUO_EVIDENCE_DIR) await page.screenshot({ path: process.env.ARTDUO_EVIDENCE_DIR + "/pair-" + width + ".png" });
    await page.keyboard.press("Space");
    await expect(compare).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Escape");
    await expect(reader).toBeHidden();
    await expect(label.locator("strong")).toHaveText(current);
    await expect(label).toBeFocused();
  });
}
