import { existsSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

test("a slow work keeps its own composition without recording arrival, and a failed work can retry", async ({ page }) => {
  test.skip(!existsSync(path.resolve(process.cwd(), "../../.cache/artduo-derived/preview-hints-v1.json")),
    "Run release:prepare-media -- --offline for the optional wall previews.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    window.addEventListener("artduo:artwork-ready", event => {
      document.documentElement.dataset.lastArrival = (event as CustomEvent).detail.artworkId;
    });
  });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let fail = true;
  await page.route("**/artduo-artwork/artic-16568?**", async route => {
    await pending;
    if (fail) return route.fulfill({ status: 503, body: "" });
    return route.continue();
  });
  await page.goto("/gallery/local/immersive?query=quiet&view=experience&releaseVersion=2026-11-19-open-gap-739&recipeVersion=experience-v1&phase=walk&artworkId=artic-16568",
    { waitUntil: "domcontentloaded" });
  const room = page.getByTestId("experience-room");
  try {
    await expect(room).toHaveAttribute("data-artwork-hint", "on", { timeout: 30_000 });
    await expect(room).toHaveAttribute("data-artwork-reveal", "waiting");
    await expect(room.locator(".experience-swipe-cue")).toHaveCount(0);
    await expect(room.locator(".immersive-artwork-frame")).toHaveCSS("background-image", /^url\("data:image\/webp;base64,/);
    await expect(page.locator("html")).not.toHaveAttribute("data-last-arrival", /.+/);
  } finally { release(); }
  const retry = page.getByRole("button", { name: "重试载入" });
  // On a direct visit the placeholder can paint before client hydration.
  await expect(retry).toBeVisible({ timeout: 30_000 });
  await expect(room.locator(".experience-swipe-cue")).toHaveCount(0);
  await expect(room).not.toHaveAttribute("data-artwork-hint", "on");
  await expect(page.locator("html")).not.toHaveAttribute("data-last-arrival", /.+/);
  fail = false;
  await retry.click();
  await expect(room).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 30_000 });
  await expect(room).not.toHaveAttribute("data-artwork-hint", "on");
  await expect(page.locator("html")).toHaveAttribute("data-last-arrival", "artic-16568");
  await expect(room.locator(".experience-swipe-cue")).toHaveCount(1);
});
