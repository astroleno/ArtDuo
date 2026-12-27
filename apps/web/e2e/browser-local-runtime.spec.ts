import { expect, test } from "@playwright/test";

import { gotoApp } from "./helpers";

test.describe("server-rendered routes", () => {
  test.use({ javaScriptEnabled: false });
  test("a route preview and every artwork link work without a browser worker", async ({ page }) => {
    const query = "给我三幅有桅杆的画";
    await gotoApp(page, "/gallery?" + new URLSearchParams({ view: "route", query, runtime: "worker-fail" }));
    await expect(page.getByRole("heading", { name: "这次的展览" })).toBeVisible();
    const works = page.getByRole("region", { name: "本次展览作品" }).getByRole("link");
    await expect(works).toHaveCount(3);
    const destinations = (await works.evaluateAll(nodes => nodes.map(a => (a as HTMLAnchorElement).href))).map(href => new URL(href));
    const ids = destinations.map(url => url.searchParams.get("artworkId"));
    expect(new Set(ids).size).toBe(3);
    for (const { searchParams } of destinations) {
      expect(searchParams.get("artworkId")).toBeTruthy();
      expect(searchParams.get("query")).toBe(query);
      expect(searchParams.get("phase")).toBe("walk");
      expect(searchParams.get("curationId")).toMatch(/^[a-f0-9]{64}$/);
      expect(searchParams.get("curationId")).toBe(destinations[0]!.searchParams.get("curationId"));
    }
  });

  test("an unconfirmed joint subject offers a separate walk without changing the original request", async ({ page }) => {
    const query = "I want a quiet moonlit room";
    await gotoApp(page, "/gallery?" + new URLSearchParams({ view: "route", query, runtime: "worker-fail" }));
    await expect(page.getByRole("heading", { name: "暂未找到合适的作品" })).toBeVisible();
    await expect(page.getByText(query, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "先看室内，再看月光" })).toBeVisible();
    const edit = await page.getByRole("link", { name: "修改原句" }).getAttribute("href");
    expect(new URL(edit!, page.url()).searchParams.get("query")).toBe(query);
    await page.getByRole("link", { name: "先看室内，再看月光" }).click();
    await expect(page.getByRole("heading", { name: "这次的展览" })).toBeVisible();
    await expect(page.getByRole("region", { name: "本次展览作品" }).getByRole("link")).toHaveCount(6);
    expect(new URL(page.url()).searchParams.get("query")).toBe("安静一点，先看室内，再看月光");
    await page.goBack();
    await expect(page.getByText(query, { exact: true })).toBeVisible();
  });
});
