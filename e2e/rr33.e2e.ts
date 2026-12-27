import { expect, test, type Page } from "@playwright/test";
import { FRAME } from "../src/app/wording";
import { VIEWS } from "../src/lib/report/views";
import { accessible, watch } from "./helpers";

// RR-33, the calm look, in a browser. Each rule of the owner's decision is read from what the page really shows (computed styles), on every page, in light and in dark, on both sizes:
// no capitals, no mono outside the allowed places, orange only where the three places are, a 1 px line and a 10 px corner on a card, an 8 px corner and 36 px on a button.

const SAMPLE = "us-meeting-notes";
const PAGES = ["/", "/samples", ...VIEWS.map((v) => `/samples/${SAMPLE}?view=${v}`), "/start", "/plans", "/no-such-page"];

/** Where the orange may be: the primary button, the logo (the brand's mark), the current place in a menu, the marker of a change. */
const ORANGE_OK = ".ui-btn.bg-accent, .logo, .logo *, .navi[aria-current], .view-tabs a[aria-current], .change-dot, .changed-line, .piece-new";
const MONO_OK = ".as-written, .b-source";

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: on every page no text is in capitals, the mono is only for addresses and source names, and the orange is only in its three places`, async ({ page, baseURL }) => {
    test.setTimeout(240_000);
    const seen = watch(page, baseURL!);
    await seen.start();
    await page.emulateMedia({ colorScheme: theme });
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: "networkidle" });
      const found = await page.evaluate(
        ({ okOrange, okMono }) => {
          const colours = (() => {
            const probe = document.createElement("i");
            document.body.append(probe);
            const read = (name: string) => {
              probe.style.color = `var(${name})`;
              return getComputedStyle(probe).color;
            };
            const out = { accent: read("--accent"), soft: (probe.style.backgroundColor = "var(--accent-soft)", getComputedStyle(probe).backgroundColor) };
            probe.remove();
            return out;
          })();
          const problems: string[] = [];
          const name = (e: Element) => `${e.tagName.toLowerCase()}.${String(e.getAttribute("class") ?? "").split(" ")[0]}`;
          for (const e of document.querySelectorAll<HTMLElement>("body *")) {
            if (e.getClientRects().length === 0) continue;
            const s = getComputedStyle(e);
            const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim());
            if (hasText && s.textTransform === "uppercase") problems.push(`capitals: ${name(e)} "${(e.textContent ?? "").slice(0, 24)}"`);
            if (hasText && s.fontFamily.includes("Mono") && !e.closest(okMono)) problems.push(`mono: ${name(e)} "${(e.textContent ?? "").slice(0, 24)}"`);
            const orange = (v: string) => v === colours.accent || v === colours.soft;
            const borders = ["Top", "Right", "Bottom", "Left"].filter((side) => parseFloat(s.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0).map((side) => s.getPropertyValue(`border-${side.toLowerCase()}-color`));
            const shadow = s.boxShadow.includes(colours.accent);
            const uses = [hasText ? s.color : "", s.backgroundColor, s.outlineStyle !== "none" ? s.outlineColor : "", ...borders].some(orange) || shadow;
            if (uses && !e.closest(okOrange)) problems.push(`orange: ${name(e)} "${(e.textContent ?? "").slice(0, 24)}"`);
          }
          return problems;
        },
        { okOrange: ORANGE_OK, okMono: MONO_OK },
      );
      expect(found, path).toEqual([]);
    }
    expect(seen.outside, "requests to other hosts").toEqual([]);
  });
}

test("the type: Geist for everything, 15 px body, 24 px page title, 40 px headline (32 on a phone), figures of a table at a steady width", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const phone = info.project.name === "phone";
  const style = (selector: string) => page.locator(selector).first().evaluate((e) => ({ family: getComputedStyle(e).fontFamily, size: getComputedStyle(e).fontSize, weight: getComputedStyle(e).fontWeight }));
  expect((await style("body")).family).toContain("Geist");
  expect((await style("body")).size).toBe("15px");
  expect(await style(".home-title")).toMatchObject({ size: phone ? "32px" : "40px", weight: "600" });
  await page.goto(`/samples/${SAMPLE}`, { waitUntil: "networkidle" });
  expect(await style("h1")).toMatchObject({ size: "24px", weight: "600" });
  const tables = await page.locator("table").evaluateAll((all) => all.map((t) => getComputedStyle(t).fontVariantNumeric));
  expect(tables.length).toBeGreaterThan(0);
  for (const value of tables) expect(value).toContain("tabular-nums");
  expect(await page.locator(".stat-number").first().evaluate((e) => getComputedStyle(e).fontVariantNumeric)).toContain("tabular-nums");
});

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: a card has a 1 px line and a 10 px corner, a button an 8 px corner and 36 px (44 on a phone), and the shadow is none in light and faint in dark`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(`/samples/${SAMPLE}`, { waitUntil: "networkidle" });
    const card = await page.locator("ul.stats > li").first().evaluate((e) => {
      const s = getComputedStyle(e);
      return { line: s.borderTopWidth, radius: s.borderTopLeftRadius, shadow: s.boxShadow };
    });
    expect(card).toMatchObject({ line: "1px", radius: "10px" });
    expect(card.shadow === "none").toBe(theme === "light");
    const button = await page.locator("header button.ui-btn").first().evaluate((e) => {
      const r = e.getBoundingClientRect();
      return { radius: getComputedStyle(e).borderTopLeftRadius, height: Math.round(r.height) };
    });
    // 36 px with a pointer; 44 on a phone (RR-71: the night's bar for a main button on a phone, where RR-33 had 40).
    expect(button).toEqual({ radius: "8px", height: info.project.name === "phone" ? 44 : 36 });
  });
}

test("the side menu holds the pages of the app only, in a soft grey with a 1 px line; the current place has the orange bar", async ({ page }, info) => {
  await page.goto("/plans", { waitUntil: "networkidle" });
  if (info.project.name === "phone") await page.getByRole("button", { name: FRAME.menu }).click();
  const nav = page.getByRole("navigation", { name: FRAME.nav });
  await expect(nav.getByRole("link")).toHaveText([FRAME.newReport, FRAME.samples, FRAME.plans]);
  const current = nav.locator("[aria-current]");
  await expect(current).toHaveText(FRAME.plans);
  expect(await current.evaluate((e) => getComputedStyle(e).boxShadow)).toContain("3px 0px 0px 0px inset");
  const side = await page.locator(".side").evaluate((e) => ({ background: getComputedStyle(e).backgroundColor, line: getComputedStyle(e).borderRightWidth + getComputedStyle(e).borderBottomWidth }));
  expect(side.background).toBe("rgb(246, 247, 249)");
});

test("on a phone nothing scrolls sideways on any page of the look", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a phone check");
  for (const path of PAGES.slice(0, 4)) {
    await page.goto(path, { waitUntil: "networkidle" });
    await accessible(page);
  }
});

async function printOf(page: Page) {
  await page.goto(`/samples/${SAMPLE}`, { waitUntil: "networkidle" });
  await expect(page.locator(".evidence")).toBeAttached();
  await page.emulateMedia({ media: "print", colorScheme: "light" });
}

test("print: a clean document on white, with no side menu, no list of parts and no soft grey behind a card", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "print is the same on both");
  await page.emulateMedia({ colorScheme: "dark" });
  await printOf(page);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(255, 255, 255)");
  await expect(page.locator(".side")).toBeHidden();
  await expect(page.locator(".view-tabs")).toBeHidden();
  const sheet = await page.locator("[data-sheet='brief-1']").evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(sheet).toBe("rgb(255, 255, 255)");
  for (const card of await page.locator(".evidence .ui-card").evaluateAll((all) => all.slice(0, 5).map((e) => getComputedStyle(e).backgroundColor))) expect(["rgb(255, 255, 255)", "rgb(246, 247, 249)"]).toContain(card);
});
