import { expect, test } from "@playwright/test";

import { gotoApp } from "./helpers";

test("landing page does not horizontally overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoApp(page, "/");

  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);
});

test("gallery waits for explicit intent when no query is provided", async ({ page }) => {
  await gotoApp(page, "/gallery");

  await expect(page.locator("#experience-query")).toHaveValue("");
  await expect(page.locator(".experience-route-work")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "开始观展" })).toBeVisible();
});

test("gallery shows an empty state for a query with no searchable terms", async ({ page }) => {
  await gotoApp(page, "/gallery?view=route&query=!!!");

  await expect(page.getByRole("heading", { name: "你想看什么？" })).toBeVisible();
  await expect(page.locator(".experience-route-work")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "清空输入" })).toBeVisible();
  await page.getByRole("link", { name: "修改原句" }).click();
  const field = page.locator("#experience-query");
  await expect(field).toHaveValue("!!!");
  await page.getByRole("button", { name: "开始观展" }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#experience-query-message")).toContainText("海浪");
  await field.fill("🌊");
  await expect(field).not.toHaveAttribute("aria-invalid", "true");
});

test("the first preview opens on the same painting in its matched gallery", async ({ page }) => {
  await gotoApp(page, "/gallery?view=route&query=I+want+quiet+moonlight");
  const works = page.locator(".experience-route-work");
  await expect(works).toHaveCount(6);
  const opening = new URL((await works.first().getAttribute("href"))!, page.url());
  const id = opening.searchParams.get("artworkId")!;
  expect(id).toBeTruthy();
  await page.getByRole("link", { name: "进入展览" }).click();
  await expect(page.getByTestId("experience-room")).toHaveAttribute("data-scene-state", "ready", { timeout: 20_000 });
  expect(new URL(page.url()).searchParams.get("artworkId")).toBe(id);
  await expect(page.locator("img.experience-room-backdrop")).toBeVisible();
  await expect(page.locator(".immersive-preview-image")).toHaveAttribute("src", new RegExp("/artduo-artwork/" + id));
});

test("background scene assets are served by the web app", async ({ page }) => {
  const response = await page.request.get("/artduo-gallery/bg-framed-classical-gallery-light-cream-014.png");

  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("image/png");
});

test("the default experience exposes its image fallback when loading fails", async ({ page }) => {
  await page.route("**/*", (route) => {
    if (route.request().resourceType() === "image") {
      return route.abort();
    }

    return route.continue();
  });
  await gotoApp(page, "/gallery/local/immersive?query=I+want+quiet+moonlight&phase=walk");

  await expect(page.getByRole("status")).toContainText("这件作品暂时无法载入");
  await expect(page.getByRole("button", { name: "重试载入" })).toBeEnabled();
  await expect(page.getByTestId("experience-room")).toHaveAttribute("data-scene-state", "fallback");
});

test("unknown artwork detail routes render the not-found state", async ({ page }) => {
  await gotoApp(page, "/artwork/not-a-real-artwork");

  await expect(page.getByRole("heading", { name: "作品未找到" })).toBeVisible();
  await expect(page.getByRole("link", { name: "返回 Gallery" })).toBeVisible();
});
