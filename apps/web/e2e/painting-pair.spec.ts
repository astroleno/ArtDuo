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
    const body = reader.locator(".experience-reading-body");
    const priorScroll = await body.evaluate(element => (element.scrollTop = 100, element.scrollTop));
    await expect(compare).toHaveAttribute("aria-expanded", "false");
    await expect(reader.locator(".experience-pair img")).toHaveCount(0);
    await compare.focus();
    await page.keyboard.press("Enter");
    await expect(compare).toHaveAttribute("aria-expanded", "true");
    await expect(reader.locator(".experience-pair figcaption")).toContainText(title);
    await expect(reader.locator(".experience-pair p")).not.toBeEmpty();
    await expect.poll(() => reader.locator(".experience-pair img").evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    await expect(body).toBeHidden();
    await expect(reader.locator(".experience-pair-credit strong")).toHaveCount(2);
    await expect(reader.locator(".experience-reading-artwork .experience-pair-credit")).toContainText(current);
    // No extra scroll to find the previous work or the connection.
    for (const node of [".experience-pair img", ".experience-reading-artwork img", ".experience-pair p"]) {
      await expect(reader.locator(node)).toBeInViewport({ ratio: .99 });
    }
    expect(await reader.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    if (process.env.ARTDUO_EVIDENCE_DIR) await page.screenshot({ path: process.env.ARTDUO_EVIDENCE_DIR + "/pair-" + width + ".png" });
    await page.keyboard.press("Space");
    await expect(compare).toHaveAttribute("aria-expanded", "false");
    expect(await body.evaluate(element => element.scrollTop)).toBe(priorScroll);
    await page.keyboard.press("Escape");
    await expect(reader).toBeHidden();
    await expect(label.locator("strong")).toHaveText(current);
    await expect(label).toBeFocused();
  });
}

test.describe("touch navigation", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("loading the visible strip leaves distant previews idle until scrolled into view", async ({ page }) => {
    await page.goto(walk, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "进入展厅" }).tap();
    await page.getByRole("button", { name: /查看本场作品/ }).tap();
    const route = page.getByRole("dialog", { name: "本场作品" });
    const items = route.locator(".artduo-artwork-strip button");
    await expect(items.nth(1).locator("img")).toHaveAttribute("src", /previewVersion/);
    await expect(items.last().locator("img")).not.toHaveAttribute("src");
    await items.last().scrollIntoViewIfNeeded();
    await expect(items.last().locator("img")).toHaveAttribute("src", /previewVersion/);
    await items.nth(1).tap();
    await expect(page.getByRole("button", { name: /第 2 件/ })).toBeVisible();
  });

  test("after retrying a failed reader image, comparison restores both large frames", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(walk, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "进入展厅" }).tap();
    const room = page.getByTestId("experience-room");
    await expect(room).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 30_000 });
    await page.getByRole("button", { name: "下一件作品" }).tap();
    await expect(page.getByRole("button", { name: /第 2 件/ })).toBeVisible();
    await expect(room).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 30_000 });
    await page.evaluate(() => {
      const original = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = function () {
        if (!this.closest(".experience-reading-artwork")) return original.call(this);
        HTMLImageElement.prototype.decode = original;
        return Promise.reject(new Error("Simulated reader decode failure"));
      };
    });
    await page.locator("button.experience-plaque-heading").tap();
    const reader = page.locator("dialog.experience-reading-layer");
    await reader.getByRole("button", { name: "重试图片" }).tap();
    await expect(reader).toHaveAttribute("data-image-layout", "compact");
    const toggle = reader.getByRole("button", { name: /与上一幅对照/ });
    await toggle.tap();
    await expect(reader).toHaveAttribute("data-image-layout", "full");
    await expect.poll(() => reader.locator(".experience-reading-artwork img").evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThan(100);
    await toggle.tap();
    await expect(reader).toHaveAttribute("data-image-layout", "compact");
  });

  test("a lost preview and rapid comparison taps preserve the route offline", async ({ page, context }) => {
    await page.goto(walk, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "进入展厅" }).tap();
    const room = page.getByTestId("experience-room");
    await expect(room).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 30_000 });
    await page.getByRole("button", { name: "下一件作品" }).tap();
    const index = page.getByRole("button", { name: /第 2 件/ });
    await expect(index).toBeVisible();
    await expect(room).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 30_000 });
    await page.locator("button.experience-plaque-heading").tap();
    const compare = page.getByRole("button", { name: "与上一幅对照" });
    await expect(compare).toBeEnabled();
    await context.setOffline(true);
    try {
      await compare.tap();
      const pair = page.getByRole("region", { name: "画面之间" });
      // A browser can serve the previous image from memory while offline.
      await pair.evaluate(el => el.querySelector("img")?.dispatchEvent(new Event("error")));
      await expect(pair.locator("figcaption")).toContainText("预览暂不可用");
      await expect(pair.locator("p")).not.toBeEmpty();
      await compare.tap();
      await compare.tap();
      await expect(compare).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Escape");
      await expect(index).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
    await page.getByRole("button", { name: "下一件作品" }).tap();
    await expect(page.getByRole("button", { name: /第 3 件/ })).toBeVisible();
  });
});
