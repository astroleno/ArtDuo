import { expect, test } from "@playwright/test";

const fixtureUrl = `/e2e-experience?${new URLSearchParams({ query: "有点累，撑了很久", releaseVersion: "2026-04-25-curation-b", artworkId: "met-662131", recipeVersion: "experience-v1", phase: "walk", depth: "valid", lifecycle: "1" })}`;

test("twenty moves, lightbox, backgrounding and three remounts release renderer resources", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const programs = new Set<WebGLProgram>();
    const textures = new Set<WebGLTexture>();
    const frames = new Set<number>();
    let peakPrograms = 0;
    let draws = 0;
    const prototype = WebGLRenderingContext.prototype;
    const createProgram = prototype.createProgram;
    const deleteProgram = prototype.deleteProgram;
    const createTexture = prototype.createTexture;
    const deleteTexture = prototype.deleteTexture;
    const drawArrays = prototype.drawArrays;
    prototype.createProgram = function () { const value = createProgram.call(this); if (value) programs.add(value); peakPrograms = Math.max(peakPrograms, programs.size); return value; };
    prototype.deleteProgram = function (value) { if (value) programs.delete(value); deleteProgram.call(this, value); };
    prototype.createTexture = function () { const value = createTexture.call(this); if (value) textures.add(value); return value; };
    prototype.deleteTexture = function (value) { if (value) textures.delete(value); deleteTexture.call(this, value); };
    prototype.drawArrays = function (...args) { draws += 1; drawArrays.apply(this, args); };
    const request = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      const id = request((time) => { frames.delete(id); callback(time); });
      frames.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => { frames.delete(id); cancel(id); };
    Object.assign(window, { experienceResources: () => ({ programs: programs.size, textures: textures.size, frames: frames.size, peakPrograms, draws }) });
  });
  const resources = () => page.evaluate(() => (window as unknown as { experienceResources: () => { programs: number; textures: number; frames: number; peakPrograms: number; draws: number } }).experienceResources());
  await page.goto(fixtureUrl, { waitUntil: "domcontentloaded" });
  await expect(page.locator(".experience-depth-canvas")).toHaveAttribute("data-depth-state", "ready", { timeout: 20_000 });
  const hide = () => page.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" }); document.dispatchEvent(new Event("visibilitychange")); });
  const show = () => page.evaluate(() => { Reflect.deleteProperty(document, "visibilityState"); document.dispatchEvent(new Event("visibilitychange")); });
  const released = () => expect.poll(resources).toMatchObject({ programs: 0, textures: 0 });
  for (let move = 0; move < 20; move += 1) {
    // Wake the lower controls. Moving across a painting intentionally
    // leaves them hidden when the initial image takes over three seconds.
    await page.mouse.move(800 + move, page.viewportSize()!.height - 36);
    await page.getByRole("button", { name: move % 2 === 0 ? "下一件作品" : "上一件作品" }).click();
    await expect(page.locator("button.artduo-route-trigger")).toContainText(move % 2 === 0 ? "02 / 12" : "01 / 12");
    await expect(page.locator(".experience-depth-canvas")).toHaveAttribute("data-depth-state", "ready", { timeout: 15_000 });
    // One program for the settled painting and one for its lit wall.
    await expect(page.locator(".experience-room-lighting")).toHaveAttribute("data-lighting-state", "ready");
    await expect.poll(async () => (await resources()).programs).toBe(2);
  }
  await page.getByRole("button", { name: /放大，进入画中：/ }).click();
  await expect(page.getByRole("dialog")).toHaveAttribute("data-depth-status", "ready");
  await expect(page.locator(".experience-depth-canvas")).toHaveCount(0);
  await expect(page.locator(".immersive-environment-lighting")).toHaveAttribute("data-lighting-state", "ready");
  await expect.poll(async () => (await resources()).programs).toBe(2);
  await hide();
  await released();
  await show();
  await expect(page.getByRole("dialog")).toHaveAttribute("data-depth-status", "ready");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".experience-depth-canvas")).toHaveAttribute("data-depth-state", "ready");

  // Inject the browser visibility signal; actual mobile backgrounding remains a device gate.
  await hide();
  await expect(page.locator(".experience-depth-canvas")).toHaveCount(0);
  await released();
  await show();
  await expect(page.locator(".experience-depth-canvas")).toHaveAttribute("data-depth-state", "ready");

  for (let cycle = 0; cycle < 3; cycle += 1) {
    await page.mouse.move(800, 400);
    await page.getByTestId("fixture-mount").click();
    await expect(page.getByTestId("experience-shell")).toHaveCount(0);
    await expect.poll(async () => (await resources()).programs).toBe(0);
    await expect.poll(async () => (await resources()).textures).toBe(0);
    await expect.poll(async () => (await resources()).frames).toBe(0);
    await page.getByTestId("fixture-mount").click();
    await expect(page.locator(".experience-depth-canvas")).toHaveAttribute("data-depth-state", "ready");
  }
  expect((await resources()).peakPrograms).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});

test("audio recovers from play rejection and stops on mute, hidden page and unmount", async ({ page }) => {
  await page.addInitScript(() => {
    const media: HTMLAudioElement[] = [];
    const failures: string[] = [];
    // The Web Audio path leaves HTMLMediaElement.volume at 1 and adjusts
    // the connected gain. Read that node without replacing its behaviour.
    const levels = new WeakMap<BaseAudioContext, GainNode>();
    const sources = new WeakMap<HTMLMediaElement, BaseAudioContext>();
    const gain = AudioContext.prototype.createGain;
    const source = AudioContext.prototype.createMediaElementSource;
    AudioContext.prototype.createGain = function () {
      const level = gain.call(this);
      levels.set(this, level);
      return level;
    };
    AudioContext.prototype.createMediaElementSource = function (element) {
      const node = source.call(this, element);
      sources.set(element, this);
      return node;
    };
    const volume = () => {
      const playing = media.find(audio => !audio.paused);
      if (!playing) return;
      const context = sources.get(playing);
      return (context && levels.get(context)?.gain.value) ?? playing.volume;
    };
    const OriginalAudio = window.Audio;
    window.Audio = new Proxy(OriginalAudio, { construct(Target, args) {
      const audio = new Target(args[0]);
      audio.addEventListener("error", () => failures.push(`media error ${audio.error?.code}: ${audio.error?.message}`));
      media.push(audio);
      return audio;
    } });
    let failOnce = true;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (failOnce) { failOnce = false; return Promise.reject(new DOMException("Injected play denial", "NotAllowedError")); }
      return play.call(this).catch((error: Error) => { failures.push(`${error.name}: ${error.message}`); throw error; });
    };
    Object.assign(window, { experienceAudio: () => ({ playing: media.filter((audio) => !audio.paused).length, loaded: media.filter((audio) => audio.hasAttribute("src")).length, progressed: media.some((audio) => audio.currentTime > 0), volume: volume(), rate: media.find((audio) => !audio.paused)?.playbackRate, failures }) });
  });
  const audio = () => page.evaluate(() => (window as unknown as { experienceAudio: () => { playing: number; loaded: number; progressed: boolean; volume?: number; rate?: number } }).experienceAudio());
  await page.request.get("/ambient-audio/Awakening.mp3");
  await page.goto(fixtureUrl.replace("&depth=valid", ""));
  expect((await audio()).loaded).toBe(0);
  const settings = page.getByRole("button", { name: "观展设置", exact: true });
  await settings.click();
  await page.getByRole("button", { name: "开启环境音" }).click();
  await expect(page.getByRole("button", { name: "重试环境音" })).toBeVisible();
  await page.getByRole("button", { name: "重试环境音" }).click();
  await expect.poll(audio, { timeout: 15_000 }).toMatchObject({ progressed: true, failures: [] });
  await expect(page.getByRole("button", { name: "关闭环境音" })).toBeVisible();
  await expect.poll(async () => (await audio()).progressed).toBe(true);
  expect((await audio()).playing).toBe(1);
  await page.keyboard.press("Escape");
  // The room mood determines the baseline. Reading must reduce it by 60%.
  await expect.poll(async () => (await audio()).volume).toBeGreaterThan(.075);
  await page.waitForTimeout(350);
  const baseline = (await audio()).volume!;
  expect(baseline).toBeLessThanOrEqual(.161);
  await page.locator("button.experience-plaque-heading").click();
  await expect.poll(async () => (await audio()).volume).toBeCloseTo(baseline * .4, 3);
  expect((await audio()).rate).toBe(1);
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await audio()).volume).toBeCloseTo(baseline, 3);
  await page.getByRole("button", { name: "下一件作品" }).click();
  expect((await audio()).playing).toBe(1);
  await settings.click();
  await page.getByRole("button", { name: "关闭环境音" }).click();
  await expect.poll(async () => (await audio()).loaded).toBe(0);
  await page.getByRole("button", { name: "开启环境音" }).click();
  await expect(page.getByRole("button", { name: "关闭环境音" })).toBeVisible();
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" }); document.dispatchEvent(new Event("visibilitychange")); });
  await expect(page.getByRole("button", { name: "开启环境音" })).toBeVisible();
  expect((await audio()).playing).toBe(0);
  await page.evaluate(() => { Reflect.deleteProperty(document, "visibilityState"); document.dispatchEvent(new Event("visibilitychange")); });
  await page.getByRole("button", { name: "开启环境音" }).click();
  await expect(page.getByRole("button", { name: "关闭环境音" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByTestId("fixture-mount").click();
  await expect.poll(async () => (await audio()).loaded).toBe(0);
  expect((await audio()).playing).toBe(0);
});
