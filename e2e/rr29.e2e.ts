import { expect, test } from "@playwright/test";
import { SAMPLES } from "../src/lib/samples/list";
import { accessible } from "./helpers";

// RR-29: what the launch check of the live site found, held against this computer's own production build.

const PAGES = ["/", "/plans", "/samples", "/start", ...SAMPLES.map((s) => `/samples/${s.id}`)];

test("every page can be shared: its own title, a description, an address and a picture of 1200 by 630", async ({ page, request, baseURL }) => {
  for (const path of PAGES) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const tag = (selector: string, attr = "content") => page.locator(selector).first().getAttribute(attr);
    const title = await page.title();
    expect(await tag('meta[property="og:title"]'), `${path}: og:title is the tab's title`).toBe(title);
    expect(await tag('meta[name="twitter:title"]'), `${path}: twitter:title is the tab's title`).toBe(title);
    const description = await tag('meta[name="description"]');
    expect(description?.length, `${path}: a description`).toBeGreaterThan(30);
    expect(await tag('meta[property="og:description"]'), `${path}: og:description is the description`).toBe(description);
    expect(await tag('meta[property="og:site_name"]'), `${path}: site name`).toBe("Rival Radar");
    expect(await tag('meta[name="twitter:card"]'), `${path}: card`).toBe("summary_large_image");
    expect(new URL((await tag('link[rel="canonical"]', "href"))!).pathname, `${path}: canonical`).toBe(path);

    const image = await tag('meta[property="og:image"]');
    expect(image, `${path}: a picture, at an address that is not this computer's`).toMatch(/^https:\/\/[^/]+\/opengraph-image/);
    expect(image).not.toContain("localhost");
    expect(await tag('link[rel="canonical"]', "href"), `${path}: the canonical address is not this computer's`).not.toContain("localhost");
    expect(await tag('meta[property="og:image:width"]')).toBe("1200");
    expect(await tag('meta[property="og:image:height"]')).toBe("630");
    expect((await tag('meta[property="og:image:alt"]'))?.length, `${path}: the picture has alt text`).toBeGreaterThan(10);
    // The picture is asked for on this server: the address in the tag is built for the production site.
    const res = await request.get(new URL(new URL(image!).pathname, baseURL).toString());
    expect(res.status(), `${path}: the picture opens`).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
    const png = await res.body();
    expect(png.subarray(1, 4).toString(), "a PNG").toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], "its size").toEqual([1200, 630]);
    expect(png.length, "under 300 KB").toBeLessThan(300 * 1024);
  }
});

test("a sample's page describes that sample, not the whole site", async ({ page }) => {
  await page.goto(`/samples/${SAMPLES[0].id}`, { waitUntil: "domcontentloaded" });
  expect(await page.locator('meta[name="description"]').getAttribute("content")).toBe(SAMPLES[0].idea);
});

// CLICK-PATH / polish: the dead-click sweep and axe found these only on the live site's offer view.
for (const sample of SAMPLES) {
  test(`${sample.id}: the offer view has no serious accessibility problem (a cell's name starts with the words that are shown)`, async ({ page }) => {
    await page.goto(`/samples/${sample.id}?view=offer`, { waitUntil: "networkidle" });
    await page.waitForSelector("[data-report]");
    await accessible(page);
  });
}

test("the stylesheet that is served has no rule that moves every property at once", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const css = await page.evaluate(async () => (await Promise.all([...document.querySelectorAll("link[rel=stylesheet]")].map(async (l) => (await fetch((l as HTMLLinkElement).href)).text()))).join("\n"));
  expect(css.length, "a stylesheet was read").toBeGreaterThan(10_000);
  expect(css.match(/transition(-property)?:\s*all|will-change:\s*all/g) ?? []).toEqual([]);
  expect(css, "the class that a test or document names in order to ban it").not.toContain(".transition-all");
});
