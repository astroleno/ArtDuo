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

async function readyAt(page: Page, index: number) {
  await expect(routeButton(page)).toHaveAccessibleName(new RegExp("第 "+index+" 件"));
  await expect(page.getByTestId("experience-room")).toHaveAttribute("data-artwork-reveal","settled");
  await expect(page.locator(".experience-walk")).not.toHaveClass(/is-transitioning/);
  await page.mouse.move(24+index, 30);
}
async function workCount(page: Page) {
  return Number((await routeButton(page).getAttribute("aria-label"))!.match(/共 (\d+) 件/)![1]);
}

test("normal walking offers one extra painting, preserves the next artwork and restores the choice", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await enter(page);
  const plan = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.startsWith("artduo.artpad.visit.v1."))!;
    return JSON.parse(localStorage[key]);
  });
  // Walk without opening the extra work. A sculpture may move the invitation.
  const invite = page.locator(".experience-paint-invitation");
  const total = await workCount(page);
  let offered = 0;
  for (let i=1; i<total; i++) {
    await readyAt(page, i);
    if (await invite.count()) {
      expect(i).toBeLessThan(total-1);
      expect(offered).toBe(0);
      offered = i;
    }
    await page.keyboard.press("ArrowRight");
    await expect(pad(page)).toHaveCount(0);
  }
  expect(offered).toBeGreaterThan(0);
  const next = new RegExp("第 "+total+" 件");
  await expect(routeButton(page)).toHaveAccessibleName(next);
  await expect(page).toHaveURL(/artworkId=/);
  await page.reload();
  await expect(routeButton(page)).toHaveAccessibleName(next);
  await open(page);
  await expect(pad(page)).toHaveAttribute("data-work",plan.work);
  await page.keyboard.press("Escape");
  await expect(routeButton(page)).toHaveAccessibleName(next);
});

for (const [index,work] of ["grid","lilies","wave","starry","willow","bamboo","mist","jatte","petals","geese","wheat","etch"].entries()) {
  test(work+" supports painting, sampling, undo, original, export and continuation",async ({browser})=>{
    const touch = index < 2 || (index >= 4 && index % 2 === 0);
    const collection = index >= 4;
    const context = await browser.newContext({viewport:{width:touch ? 390 : 1440,height:844},
      isMobile:touch, hasTouch:touch, reducedMotion:"reduce"});
    try {
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror",e=>errors.push(e.message));
      if (collection) {
        await page.goto("/memories");
        await page.getByRole("button",{name:/挑一幅画/}).click();
        await expect(page.locator(".artpad-shelf button")).toHaveCount(12);
        await page.locator('[data-piece="'+work+'"]').click();
        await expect(picture(page)).toBeVisible();
      } else {
        await enter(page);
        await page.evaluate(work => {
          const key = Object.keys(localStorage).find(k=>k.startsWith("artduo.artpad.visit.v1."))!;
          localStorage[key] = JSON.stringify({work,after:2});
        },work);
        await page.reload();
        await open(page);
      }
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
      await click(collection ? "返回长廊" : "返回展厅");
      await page.getByRole("button",{name:"继续画"}).click();
      await click("保存创作"); await expect(room.getByRole("button",{name:"已保存"})).toBeVisible();
      const download = page.waitForEvent("download");
      await click("下载 PNG"); expect((await download).suggestedFilename()).toContain(".png");
      await click(collection ? "返回长廊" : "返回展厅");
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

test("the route picker waits for the interactive exhibit on direct entry", async ({page}) => {
  const walk = start.replace("phase=preface","phase=walk");
  await page.route("**/*.js*", handler => handler.abort());
  await page.goto(walk, {waitUntil:"domcontentloaded"});
  await expect(routeButton(page)).toBeDisabled();
  await page.unroute("**/*.js*");
  await page.reload({waitUntil:"domcontentloaded"});
  await open(page);
  await page.goBack();
  await expect(pad(page)).toBeHidden();
  await expect(routeButton(page)).toBeEnabled();
});

test("leaving a sculpture continues the show without forcing a second detour",async ({page}) => {
  await enter(page);
  const exhibitionId = await page.getByTestId("experience-shell").getAttribute("data-exhibition-id");
  await routeButton(page).click();
  await page.locator(".artduo-artwork-strip button").nth(2).click();
  await page.waitForURL(url => url.searchParams.get("route")?.split(",")[2] === url.searchParams.get("artworkId"));
  const ids = new URL(page.url()).searchParams.get("route")!.split(",");
  await page.evaluate(({exhibitionId,ids})=>{
    localStorage["artduo.artpad.visit.v1."+exhibitionId] = JSON.stringify({work:"starry",after:3});
    sessionStorage["artduo.sculpture-encounter.v1."+exhibitionId] = JSON.stringify({
      version:2,exhibitionId,status:"active",modelId:"alexander-helios",roomId:"bg-034",anchorArtworkId:ids[2],nextArtworkId:ids[3],
    });
  },{exhibitionId,ids});
  await page.reload();
  await page.getByRole("button",{name:"继续观展",exact:true}).click();
  await expect(routeButton(page)).toHaveAccessibleName(/第 4 件/);
  await expect(pad(page)).toBeHidden();
  await open(page);
  await expect(pad(page)).toHaveAttribute("data-work","starry");
});

test("brush growth is part of one gesture, including an immediate save", async ({page}) => {
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.goto("/memories");
  await page.getByRole("button",{name:/挑一幅画/}).click();
  await page.locator('[data-piece="willow"]').click();
  const canvas = picture(page);
  await expect(canvas).toBeVisible();
  const before = await pixels(page);
  await canvas.click();
  await expect(canvas).toHaveAttribute("data-growing","true");
  await expect(canvas).toHaveAttribute("data-growing","false");
  const first = await pixels(page);
  expect(first).not.toBe(before);
  const box=(await canvas.boundingBox())!;
  await canvas.click({position:{x:box.width*.32,y:box.height*.37}});
  await pad(page).getByRole("button",{name:"保存创作"}).click();
  await expect(canvas).toHaveAttribute("data-growing","false");
  const saved = await pixels(page);
  await pad(page).getByRole("button",{name:"撤销"}).click();
  expect(await pixels(page)).toBe(first);
  await pad(page).getByRole("button",{name:"重做"}).click();
  expect(await pixels(page)).toBe(saved);
  await pad(page).getByRole("button",{name:"返回长廊"}).click();
  await page.getByRole("button",{name:"返回我的创作"}).click();
  await page.getByRole("button",{name:"继续画"}).click();
  await expect(canvas).toBeVisible();
  expect(await pixels(page)).toBe(saved);
});

test("a direct sample link cycles four patches and reopens with editable history", async ({page}) => {
  await page.goto("/memories?paint=starry&tool=sample");
  const room = pad(page), canvas = picture(page);
  const button = (name:string) => room.getByRole("button",{name,exact:true});
  const slot = button("纹理 2");
  await expect(room).toHaveAttribute("data-work","starry");
  await expect(canvas).toBeVisible();
  await expect(room.locator(".artpad-bank button")).toHaveCount(4);
  const original = await pixels(page);
  await button("轮奏").click();
  await canvas.click();
  await expect(slot).toHaveAttribute("aria-pressed","true");
  const first = await pixels(page);
  expect(first).not.toBe(original);
  const thumb = () => slot.locator("i").getAttribute("style");
  const prev = await thumb();
  await button("取样").click();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x+box.width*.23,box.y+box.height*.3);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.56,box.y+box.height*.33,{steps:7});
  await expect(room.locator(".artpad-lens")).toBeVisible();
  await page.mouse.up();
  await expect(room.locator(".artpad-lens")).toHaveCount(0);
  const custom = await thumb();
  expect(custom).not.toEqual(prev);
  expect(await pixels(page)).toBe(first);
  await room.getByRole("slider").press("ArrowRight");
  await page.mouse.move(box.x+box.width*.16,box.y+box.height*.74);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.78,box.y+box.height*.74,{steps:14});
  await page.mouse.up();
  const done = await pixels(page);
  expect(done).not.toBe(first);
  await button("保存创作").click();
  await expect(button("已保存")).toBeVisible();
  await button("返回长廊").click();
  await page.getByRole("button",{name:"返回我的创作"}).click();
  await page.getByRole("button",{name:"继续画"}).click();
  await expect(canvas).toBeVisible();
  await expect(button("轮奏")).toHaveAttribute("aria-pressed","true");
  await expect(room.getByRole("slider")).toHaveValue("44");
  expect(await thumb()).toBe(custom);
  expect(await pixels(page)).toBe(done);
  await button("还原四枚采样").click();
  expect(await thumb()).toBe(prev);
  await button("撤销").click();
  expect(await pixels(page)).toBe(first);
  await button("撤销").click();
  expect(await pixels(page)).toBe(original);
  await button("重做").click();
  await button("重做").click();
  expect(await pixels(page)).toBe(done);
  await expect(button("已保存")).toBeVisible();
  await page.keyboard.press("3");
  await expect(button("纹理 3")).toHaveAttribute("aria-pressed","true");
  await button("返回画笔").click();
  await expect(button("旋涡")).toBeVisible();
});

test("paint links respect the gallery and ignore unknown works", async ({page}) => {
  await page.goto("/memories?paint=all");
  await expect(page.locator(".artpad-shelf button")).toHaveCount(12);
  await expect(pad(page)).toHaveCount(0);
  await page.goto("/memories?paint=constructor&tool=sample");
  await expect(page.getByRole("button",{name:/挑一幅画/})).toBeVisible();
  await expect(pad(page)).toHaveCount(0);
});

test("the Starry Night link prints the same swirl on Water Lilies as the sampler", async ({page}) => {
  const room = pad(page), canvas = picture(page);
  const button = (name:string) => room.getByRole("button",{name,exact:true});
  await page.goto("/memories?paint=lilies&from=starry&sample=3");
  await expect(canvas).toBeVisible();
  await expect(room).toHaveAttribute("data-work","lilies");
  await expect(room).toHaveAttribute("data-source","starry");
  await expect(button("纹理 3")).toHaveAttribute("aria-pressed","true");
  const original = await pixels(page);
  await canvas.click();
  const swirl = await pixels(page);
  expect(swirl).not.toBe(original);
  await button("撤销").click();
  await button("返回长廊").click();
  await page.locator('[data-piece="lilies"]').click();
  await expect(canvas).toBeVisible();
  expect(await pixels(page)).toBe(original);
  await button("跨画采样").click();
  const library = page.getByRole("dialog",{name:"画作与采样"});
  await library.locator('button[data-source="starry"]').click();
  await library.getByRole("button",{name:"采样旋涡"}).click();
  await expect(button("纹理 1")).toHaveAttribute("aria-pressed","true");
  await canvas.click();
  expect(await pixels(page)).toBe(swirl);
  await button("换画布").click();
  await expect(library.locator(".artpad-new-sheet")).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(library).toBeHidden();
  expect(await pixels(page)).toBe(swirl);
});

test("multiple sources replay after replacing the whole bank, including custom crops and borrowed brushes", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/memories?paint=lilies");
  const room = pad(page), canvas = picture(page);
  const click = (name:string) => room.getByRole("button",{name,exact:true}).click();
  const library = page.getByRole("dialog",{name:"画作与采样"});
  async function choose(id:string,action:string,target?:number) {
    await click("跨画采样");
    if (target) await library.getByRole("button",{name:"放入第 "+target+" 枚"}).click();
    await library.locator('button[data-source="'+id+'"]').click();
    await library.getByRole("button",{name:action,exact:true}).click();
    await expect(library).toBeHidden();
  }
  await expect(canvas).toBeVisible();
  const blank = await pixels(page);
  await choose("starry","采样旋涡");
  const box = (await canvas.boundingBox())!;
  await choose("willow","自由取样",2);
  await expect(canvas).toHaveAttribute("data-original","true");
  await canvas.click();
  await expect(canvas).toHaveAttribute("data-original","false");
  await expect(room).toHaveAttribute("data-source","willow");
  expect(await canvas.boundingBox()).toEqual(box);
  expect(await pixels(page)).toBe(blank);
  await click("纹理 1");
  await click("轮奏");
  await page.mouse.move(box.x+box.width*.22,box.y+box.height*.35);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.74,box.y+box.height*.35,{steps:12});
  await page.mouse.up();
  const printed = await pixels(page);
  expect(printed).not.toEqual(blank);
  await choose("bamboo","借用画笔");
  await click("撇叶");
  await canvas.click();
  const final = await pixels(page);
  expect(final).not.toEqual(printed);
  await choose("wave","整组采样");
  expect(await pixels(page)).toBe(final);
  await click("保存创作");
  await expect(room.getByRole("button",{name:"已保存"})).toBeVisible();
  await page.goto("/memories");
  await page.getByRole("button",{name:"继续画"}).click();
  await expect(canvas).toBeVisible();
  await expect(room).toHaveAttribute("data-source","wave");
  expect(await pixels(page)).toBe(final);
  await click("撤销");
  expect(await pixels(page)).toBe(printed);
  await click("撤销");
  expect(await pixels(page)).toBe(blank);
});

test("touch carries the bank to opaque white paper and saves a separate editable piece", async ({browser}) => {
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  try {
    await page.goto("/memories?paint=lilies&from=starry&sample=3");
    const room = pad(page), canvas = picture(page);
    const tap = (name:string) => room.getByRole("button",{name,exact:true}).tap();
    await canvas.tap();
    await tap("保存创作");
    await expect(room.getByRole("button",{name:"已保存"})).toBeVisible();
    await tap("换画布");
    await page.locator(".artpad-new-sheet").tap();
    await expect(room).toHaveAttribute("data-work","paper");
    await expect(canvas).toBeVisible();
    await expect(room).toHaveAttribute("data-source","starry");
    await expect(room.getByRole("button",{name:"纹理 3"})).toHaveAttribute("aria-pressed","true");
    expect(await canvas.evaluate((c:HTMLCanvasElement) => [c.width,c.height,
      ...c.getContext("2d")!.getImageData(10,10,1,1).data])).toEqual([1600,1200,255,255,255,255]);
    const white = await pixels(page);
    await canvas.tap();
    const print = await pixels(page);
    expect(print).not.toBe(white);
    await tap("返回画笔");
    await tap("旋涡");
    await canvas.tap({position:{x:100,y:100}});
    const painted = await pixels(page);
    expect(painted).not.toBe(print);
    await tap("返回采样");
    await tap("恢复白纸");
    expect(await pixels(page)).toBe(white);
    await tap("撤销");
    expect(await pixels(page)).toBe(painted);
    const download = page.waitForEvent("download");
    await tap("下载 PNG");
    expect((await download).suggestedFilename()).toContain("白纸创作");
    await tap("保存创作");
    await expect(room.getByRole("button",{name:"已保存"})).toBeVisible();
    await page.goto("/memories");
    await expect(page.locator(".artpad-preview")).toHaveCount(2);
    await page.locator(".artpad-preview").filter({has:page.getByAltText("白纸创作")}).tap();
    await expect(canvas).toBeVisible();
    expect(await pixels(page)).toBe(painted);
    await tap("撤销");
    expect(await pixels(page)).toBe(print);
    await tap("重做");
    await tap("换画布");
    await page.locator('.artpad-library button[data-source="bamboo"]').tap();
    await expect(room).toHaveAttribute("data-work","bamboo");
    await expect(canvas).toBeVisible();
    await expect(room).toHaveAttribute("data-source","starry");
    await tap("返回长廊");
    await expect(page.locator(".artpad-preview")).toHaveCount(2);
  } finally { await page.close(); }
});

test("a voluntary painting stays editable at closing and returns to the same ending", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await enter(page);
  const invite = page.locator(".experience-paint-invitation");
  const total = await workCount(page);
  for (let i=1; i<total-1; i++) {
    await readyAt(page, i);
    if (await invite.count()) break;
    await page.keyboard.press("ArrowRight");
  }
  await expect(invite).toBeVisible();
  await invite.click();
  await picture(page).click();
  await pad(page).getByRole("button",{name:"保存创作"}).click();
  await expect(pad(page).getByRole("button",{name:"已保存"})).toBeVisible();
  const saved = await pixels(page);
  await pad(page).getByRole("button",{name:/下一件/}).click();
  await routeButton(page).click();
  await page.locator(".artduo-artwork-strip button").last().click();
  await readyAt(page, total);
  await page.getByRole("button",{name:/看完了，进入结语/}).click();
  const resume = page.getByRole("button",{name:/继续画《/});
  await resume.click();
  await expect(picture(page)).toBeVisible();
  expect(await pixels(page)).toBe(saved);
  await pad(page).getByRole("button",{name:"返回结语"}).click();
  await expect(resume).toBeVisible();
});

test("the walk prepares only the selected painting and opens it without a second transfer", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await enter(page);
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k=>k.startsWith("artduo.artpad.visit.v1."))!;
    localStorage.setItem(key, JSON.stringify({work:"lilies",after:3}));
  });
  const scans: string[] = [];
  // Interception disables the HTTP cache: an accidental second <img> load
  // cannot hide behind a locally cached response.
  await page.route("**/artpad/*", async route => {
    scans.push(new URL(route.request().url()).pathname.split("/").pop()!);
    await route.continue();
  });
  await page.reload();
  await readyAt(page,1);
  await expect.poll(()=>scans).toEqual(["lilies.webp"]);
  for (let n=2; n<=4 && !await page.locator(".experience-paint-invitation").count(); n++) {
    await page.keyboard.press("ArrowRight");
    await readyAt(page,n);
  }
  await page.locator(".experience-paint-invitation").click();
  await expect(picture(page)).toBeVisible();
  await expect(pad(page).locator(".artpad-frame img")).toHaveAttribute("src", /^blob:/);
  await picture(page).click();
  await expect(pad(page).getByRole("button",{name:"保存创作"})).toBeEnabled();
  expect(scans).toEqual(["lilies.webp"]);
});

test("a direct borrowed brush opens only its two scans and replays a wind path around a star", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  const scans = new Set<string>();
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.includes("/artpad/")) scans.add(path.split("/").pop()!);
  });
  await page.goto("/memories?paint=lilies&from=starry&tool=brush");
  const canvas = picture(page);
  await expect(canvas).toBeVisible();
  const click = (name: string) => pad(page).getByRole("button",{name,exact:true}).click();
  await click("星光");
  await canvas.click();
  const star = await pixels(page);
  await click("流风");
  await click("画中取色 2");
  const r = (await canvas.boundingBox())!;
  await page.mouse.move(r.x+r.width*.23,r.y+r.height*.49);
  await page.mouse.down();
  await page.mouse.move(r.x+r.width*.78,r.y+r.height*.49,{steps:32});
  await page.mouse.up();
  const wind = await pixels(page);
  expect(wind).not.toBe(star);
  await click("撤销");
  expect(await pixels(page)).toBe(star);
  await click("重做");
  expect(await pixels(page)).toBe(wind);
  await click("保存创作");
  await expect(pad(page).getByRole("button",{name:"已保存"})).toBeVisible();
  expect([...scans].sort()).toEqual(["lilies.webp","starry.jpg"]);
  await page.goto("/memories");
  await page.getByRole("button",{name:"继续画"}).click();
  await expect(canvas).toBeVisible();
  expect(await pixels(page)).toBe(wind);
});

test("save-data visits load painting scans only after an explicit action", async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", {
    value: {saveData:true, effectiveType:"4g"}, configurable:true,
  }));
  const scans: string[] = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.includes("/artpad/")) scans.push(path);
  });
  await page.emulateMedia({reducedMotion:"reduce"});
  await enter(page);
  const invite = page.locator(".experience-paint-invitation");
  for (let i=1; i<=await workCount(page); i++) {
    await readyAt(page,i);
    if (await invite.count()) break;
    await page.keyboard.press("ArrowRight");
  }
  await invite.focus();
  expect(scans).toEqual([]);
  await invite.click();
  await expect(picture(page)).toBeVisible();
  expect(scans.length).toBeGreaterThan(0);
});
