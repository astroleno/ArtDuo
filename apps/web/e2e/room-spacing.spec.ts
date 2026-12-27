import { expect, test, type Page } from "@playwright/test";

async function enter(page: Page) {
  await page.goto("/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=walk&query=quiet", { waitUntil: "domcontentloaded" });
  const room = page.getByTestId("experience-room");
  await expect(room).toHaveAttribute("data-scene-state", "ready", { timeout: 45_000 });
  await expect(room).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

const wallOffset = (page: Page) => page.locator(".experience-wall-plane").evaluate(el => {
  const transform = getComputedStyle(el).transform;
  return transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m41;
});

test("pausing over the next work keeps it clickable, then the controls fade over the painting", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await enter(page);
  const shell = page.getByTestId("experience-shell");
  const next = page.getByRole("button", { name: "下一件作品" });
  await page.mouse.move(720, 390);
  await expect(shell).toHaveAttribute("data-chrome-visible", "false", { timeout: 12_000 });
  // Land directly over the hidden button in one move. An intermediate
  // pointerover on already-visible controls would conceal this regression.
  const box = (await next.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(shell).toHaveAttribute("data-chrome-visible", "true");
  // Deliberately outwait the three-second idle delay while considering a turn.
  await page.waitForTimeout(3_500);
  await expect(shell).toHaveAttribute("data-chrome-visible", "true");
  await expect(next).toHaveCSS("pointer-events", "auto");
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByRole("button", { name: /第 2 件/ })).toBeVisible();
  await expect(page.getByTestId("experience-room")).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 30_000 });
  await page.waitForTimeout(3_500);
  await expect(shell).toHaveAttribute("data-chrome-visible", "true");
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByRole("button", { name: /第 3 件/ })).toBeVisible();
  await page.mouse.move(720, 390);
  await expect(shell).toHaveAttribute("data-chrome-visible", "false", { timeout: 12_000 });
});

test("the measured label clears the frame and controls on resize", async ({ page }) => {
  await enter(page);
  for (const [width, height] of [[320, 568], [568, 320], [390, 844], [844, 390], [768, 1024],
    [1024, 768], [1366, 768], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const frame = rect(".experience-frame-shadow");
      const plaque = rect(".experience-plaque");
      const heading = document.querySelector(".experience-plaque .experience-plaque-heading")!;
      const gap = Math.max(plaque.left - frame.right, frame.left - plaque.right);
      return {
        measured: Math.abs(heading.clientHeight - rect(".experience-plaque-position").height) <= 2,
        readable: heading.scrollHeight <= heading.clientHeight + 1 && heading.scrollWidth <= heading.clientWidth + 1,
        separate: gap >= 23 || plaque.top - frame.bottom >= 15,
        onWall: [frame, plaque].every(box => box.left >= 19 && box.right <= innerWidth - 19
          && box.top > rect(".experience-room-header").bottom && box.bottom < rect(".experience-walk-controls").top - 12),
        noOverflow: document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight,
      };
    }), { message: width + "×" + height }).toEqual({
      measured: true, readable: true, separate: true, onWall: true, noOverflow: true,
    });
  }
  const label = page.locator(".experience-plaque");
  await expect(label.locator(".artduo-read-cue")).toBeVisible();
  const before = await label.boundingBox();
  await label.hover();
  expect(await label.boundingBox()).toEqual(before);
  await label.click();
  await expect(page.locator(".experience-reading-layer[open]")).toBeVisible();
});

test("wall parallax keeps art and labels still and respects both motion switches", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await enter(page);
  const frame = page.locator(".experience-frame-shadow");
  const label = page.locator(".experience-plaque");
  const before = [await frame.boundingBox(), await label.boundingBox()];
  await page.mouse.move(60, 330);
  await expect.poll(() => wallOffset(page)).toBeGreaterThan(8);
  await page.mouse.move(1380, 550);
  await expect.poll(() => wallOffset(page)).toBeLessThan(-8);
  expect([await frame.boundingBox(), await label.boundingBox()]).toEqual(before);
  await page.getByRole("button", { name: "观展设置", exact: true }).click();
  const motion = page.locator(".experience-motion-choice input");
  await motion.uncheck();
  await expect(page.locator(".experience-wall-plane")).toHaveCSS("transform", "none");
  await motion.check();
  await page.getByRole("button", { name: "关闭观展设置" }).click();
  await expect(page.locator(".experience-wall-plane")).toHaveAttribute("data-parallax", "on");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.mouse.move(55, 400);
  await expect(page.locator(".experience-wall-plane")).toHaveCSS("transform", "none");
  await expect(page.locator(".experience-depth-canvas")).toHaveCount(0);
});

test.describe("touch gallery", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("wall drag springs back without requesting tilt or intercepting the label", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Uses the Chromium touch event protocol");
    await page.addInitScript(() => Object.defineProperty(DeviceOrientationEvent, "requestPermission", {
      configurable: true, value: async () => { document.documentElement.dataset.tiltRequested = "yes"; return "denied"; },
    }));
    await enter(page);
    const session = await page.context().newCDPSession(page);
    const frame = page.locator(".experience-frame-shadow");
    const before = await frame.boundingBox();
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 90, y: 700 }] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 210, y: 630 }] });
    await expect.poll(() => wallOffset(page)).toBeGreaterThan(3);
    expect(await frame.boundingBox()).toEqual(before);
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => wallOffset(page)).toBe(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-tilt-requested", "yes");
    await page.locator(".experience-plaque .experience-plaque-heading").tap();
    await expect(page.locator(".experience-reading-layer[open]")).toBeVisible();
  });
});
