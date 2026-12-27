import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("a single horizontal stroke moves one painting, leaving taps, boundaries and the reader alone", async ({ page, context }) => {
  const wish = "给我两幅，先看海浪，再看月光";
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/gallery/local/immersive?view=experience&recipeVersion=experience-v2&phase=preface&query=" + encodeURIComponent(wish),
    { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "进入展厅" }).tap();
  const room = page.getByTestId("experience-room");
  const frame = room.locator(".immersive-lightbox-trigger");
  const session = await context.newCDPSession(page);
  async function stroke(dx: number, dy = 0, fingers = 1) {
    const box = (await frame.boundingBox())!;
    const x = Math.round(box.x + box.width / 2 - dx / 4);
    const y = Math.round(box.y + box.height / 2 - dy / 4);
    const points = (part: number) => Array.from({ length: fingers }, (_, id) =>
      ({ x: x + dx * part, y: y + dy * part + id * 20, id: id + 1 }));
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(0) });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(.55) });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(1) });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  async function at(index: number) {
    await expect(page.getByRole("button", { name: new RegExp("第 " + index + " 件") })).toBeVisible();
    await expect(room).toHaveAttribute("data-artwork-reveal", "settled", { timeout: 30_000 });
    await expect(room.locator(".experience-art-lightbox")).toHaveAttribute("data-lightbox-open", "false");
  }
  await at(1);
  const first = await frame.getAttribute("aria-label");
  await stroke(95);
  await at(1);
  await stroke(7, -68);
  await at(1);
  await stroke(-95, 0, 2);
  await at(1);
  await stroke(-100, 6);
  await at(2);
  await expect(frame).not.toHaveAttribute("aria-label", first!);
  const second = await frame.getAttribute("aria-label");
  await stroke(-105);
  await at(2);
  await room.locator("button.experience-plaque-heading").tap();
  await page.getByRole("button", { name: "与上一幅对照" }).tap();
  await expect(page.locator(".experience-pair p")).toContainText("从海浪到月光");
  await stroke(90);
  await expect(page.locator(".experience-pair p")).toBeVisible();
  await page.keyboard.press("Escape");
  await at(2);
  await expect(frame).toHaveAttribute("aria-label", second!);
  await stroke(100, 8);
  await at(1);
  await expect(frame).toHaveAttribute("aria-label", first!);
  await frame.tap();
  await expect(room.locator(".experience-art-lightbox")).toHaveAttribute("data-lightbox-open", "true");
});
