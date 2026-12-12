import { expect, test, type Page } from "@playwright/test";

const start = "/gallery/local/immersive?view=experience&recipeVersion=experience-v1&phase=preface&query=quiet";
const routeButton = (page: Page) => page.getByRole("button", { name: /查看本场作品/ });
const pad = (page: Page) => page.getByRole("dialog", { name: /互动作品/ });
const picture = (page: Page) => pad(page).locator("canvas");
const pixels = (page: Page) => picture(page).evaluate((c: HTMLCanvasElement) => {
  const data = c.getContext("2d")!.getImageData(0,0,c.width,c.height).data;
  let hash = 0;
  for (let i=0; i<data.length; i+=16) hash = Math.imul(hash ^ data[i]!,16777619);
  return hash;
});
async function enter(page: Page) {
  await page.goto(start);
  await page.getByRole("button",{ name: "进入展厅" }).click();
  await expect(routeButton(page)).toBeVisible();
  await page.waitForFunction(() => Object.keys(localStorage).some(k => k.startsWith("artduo.artpad.visit.v1.")));
}
async function open(page: Page) {
  await routeButton(page).click();
  await page.locator(".artpad-invitation").click();
  await expect(picture(page)).toBeVisible();
}

test("normal walking offers one extra painting, preserves the next artwork and restores the choice", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await enter(page);
  const plan = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.startsWith("artduo.artpad.visit.v1."))!;
    return JSON.parse(localStorage[key]);
  });
  await routeButton(page).click();
  await page.locator(".artduo-artwork-strip button").nth(plan.after-1).click();
  const prev = new RegExp("第 "+plan.after+" 件");
  await expect(routeButton(page)).toHaveAccessibleName(prev);
  await page.getByRole("button",{name:"下一件作品"}).click();
  await expect(pad(page)).toHaveAttribute("data-work",plan.work);
  await pad(page).getByRole("button",{name:/下一件/}).click();
  const next = new RegExp("第 "+(plan.after+1)+" 件");
  await expect(routeButton(page)).toHaveAccessibleName(next);
  await expect(page).toHaveURL(/artworkId=/);
  await page.reload();
  await expect(routeButton(page)).toHaveAccessibleName(next);
  await open(page);
  await expect(pad(page)).toHaveAttribute("data-work",plan.work);
  await page.keyboard.press("Escape");
  await expect(routeButton(page)).toHaveAccessibleName(next);
});

for (const [index,work] of ["grid","lilies","wave","starry"].entries()) {
  test(work+" supports painting, sampling, undo, original, export and continuation",async ({browser})=>{
    const touch = index < 2;
    const context = await browser.newContext({viewport:{width:touch ? 390 : 1440,height:844},
      isMobile:touch, hasTouch:touch, reducedMotion:"reduce"});
    try {
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror",e=>errors.push(e.message));
      await enter(page);
      await page.evaluate(work => {
        const key = Object.keys(localStorage).find(k=>k.startsWith("artduo.artpad.visit.v1."))!;
        localStorage[key] = JSON.stringify({work,after:2});
      },work);
      await page.reload();
      await open(page);
      const room = pad(page);
      const click = (name: string) => room.getByRole("button",{name,exact:true}).click();
      await expect(room).toHaveAttribute("data-work",work);
      expect(await room.evaluate(el=>el.scrollWidth===el.clientWidth && el.scrollHeight===el.clientHeight)).toBe(true);
      const original = await pixels(page);
      const draw = async (x:number,y:number) => {
        const rect = (await picture(page).boundingBox())!;
        const pos = {x:rect.width*x,y:rect.height*y};
        if (touch) await picture(page).tap({position:pos});
        else {
          await page.mouse.move(rect.x+pos.x,rect.y+pos.y);
          await page.mouse.down();
          await page.mouse.move(rect.x+pos.x+86,rect.y+pos.y+52,{steps:10});
          await page.mouse.up();
        }
      };
      await draw(.5,.4);
      const first = await pixels(page);
      expect(first).not.toBe(original);
      await click("撤销"); expect(await pixels(page)).toBe(original);
      await click("重做"); expect(await pixels(page)).toBe(first);
      await click("对照原画"); await expect(picture(page)).toHaveAttribute("data-original","true");
      await click("对照原画");
      for (const i of [1,2]) {
        await room.locator(".artpad-brushes button").nth(i).click();
        const before = await pixels(page);
        await draw(.68,.27+i*.1); expect(await pixels(page)).not.toBe(before);
      }
      await click("吸取颜色"); await draw(.55,.38);
      await click("采样原画纹理"); await draw(.1,.59); await draw(.55,.55);
      const painted = await pixels(page);
      await click("恢复原画"); expect(await pixels(page)).toBe(original);
      await click("撤销"); expect(await pixels(page)).toBe(painted);
      await click("返回展厅");
      await page.getByRole("button",{name:"继续画"}).click();
      await click("保存创作"); await expect(room.getByRole("button",{name:"已保存"})).toBeVisible();
      const download = page.waitForEvent("download");
      await click("下载 PNG"); expect((await download).suggestedFilename()).toContain(".png");
      await click("返回展厅");
      await page.goto("/memories");
      await page.getByRole("button",{name:"继续画"}).click();
      await expect(picture(page)).toBeVisible();
      expect(await pixels(page)).toBe(painted);
      await click("返回长廊");
      await page.getByRole("button",{name:"移除创作"}).click();
      await page.getByRole("button",{name:"确认移除创作"}).click();
      await expect(page.locator(".artpad-preview")).toHaveCount(0);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}
