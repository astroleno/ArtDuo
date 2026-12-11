import { expect, test } from "@playwright/test";

for (const reduced of [false, true]) {
  test(`night gallery and artwork detail round trip with reduced motion ${reduced}`, async ({ page }) => {
    await page.setViewportSize({ width: reduced ? 390 : 1440, height: 844 });
    await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
    await page.addInitScript(() => {
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (frames, options) {
        if (typeof options === "object" && options.id?.startsWith("artduo-arrival-"))
          document.documentElement.dataset.arrival = options.id.slice("artduo-arrival-".length);
        return animate.call(this, frames, options);
      };
    });
    await page.goto("/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=preface&query=quiet");
    await page.getByRole("button", { name: "进入展厅" }).click();
    const room = page.locator(".experience-room");
    await expect(room).toHaveAttribute("data-gallery-light", "day");
    await page.getByRole("button", { name: "观展设置" }).click();
    await page.getByRole("button", { name: "夜展", exact: true }).click();
    await page.getByRole("button", { name: "关闭观展设置" }).click();
    await expect(room).toHaveAttribute("data-gallery-light", "night");
    await page.reload();
    await expect(room).toHaveAttribute("data-gallery-light", "night");
    const id = new URL(page.url()).searchParams.get("artworkId");
    await page.getByRole("button", { name: /读展签/ }).click();
    await page.getByRole("button", { name: "更多作品资料" }).click();
    await expect(page.locator(".experience-artwork-page img.detail-artwork-image")).toBeVisible();
    if (!reduced) await expect(page.locator("html")).toHaveAttribute("data-arrival", "detail");
    await page.getByRole("link", { name: "返回刚才的位置" }).click();
    await expect(room).toHaveAttribute("data-gallery-light", "night");
    await expect(page.locator(".experience-art-lightbox")).toHaveAttribute("data-image-state", "ready");
    expect(new URL(page.url()).searchParams.get("artworkId")).toBe(id);
    if (reduced) await expect(page.locator("html")).not.toHaveAttribute("data-arrival", /.+/);
    else await expect(page.locator("html")).toHaveAttribute("data-arrival", "wall");
  });
}
