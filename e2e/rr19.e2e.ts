import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ANSWER_VIEW, FRAME, HOME_LOOK, REPORT_VIEW } from "../src/app/wording";
import { parseReportFile } from "../src/lib/report/file";
import { SOURCE_KINDS } from "../src/lib/report/sourceKinds";
import type { Change, Report } from "../src/lib/report/types";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { accessible, watch } from "./helpers";

// RR-19, "Operator". The zero-tolerance gate: every blip, cell and count on the home page is worked out here again from the saved files, without the code that the page uses, and the
// page must show exactly that and no other competitor's name. Then the motion, with and without a visitor who asks for less; the look of a report; and the pictures of part D
// (screenshots/rr-19, not committed).

const sample = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const reports = SAMPLES.map(({ id }) => ({ id, report: sample(id) }));

const newest = (changes: Change[]) => [...changes].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt) || b.before.capturedAt.localeCompare(a.before.capturedAt) || a.id.localeCompare(b.id))[0];
const priceChange = (report: Report) => newest(report.pricing.flatMap((p) => p.priceMoves).filter((c) => c.field === "price"));
const offerLine = (report: Report) => report.sources.couldNotRead.find((n) => n.what.startsWith("Price changes of ") && n.reason.includes("words show a discount or an offer"));

/** The blip each sample should have: its newest price change, else the newest change in how a competitor describes itself (RR-24, part E). */
const blips = reports.flatMap(({ id, report }): { id: string; name: string; says: string | RegExp; anchor: string }[] => {
  const price = priceChange(report);
  if (price) return [{ id, name: price.competitor, says: /^Price/, anchor: `claim-${price.id}` }];
  const change = newest(report.positioning.flatMap((p) => p.changes).filter((c) => c.field === "headline" || c.field === "audience"));
  return change ? [{ id, name: change.competitor, says: change.field === "headline" ? HOME_LOOK.blip.headline : HOME_LOOK.blip.audience, anchor: `claim-${change.id}` }] : [];
});

test("every blip, cell and count on the home page is what the saved samples hold, and no other name is there", async ({ page, baseURL }) => {
  const seen = watch(page, baseURL!);
  await seen.start();
  await page.goto("/", { waitUntil: "networkidle" });

  // The blips.
  const shown = page.getByRole("list", { name: HOME_LOOK.radar }).getByRole("listitem");
  await expect(shown).toHaveCount(blips.length);
  for (const [i, blip] of blips.entries()) {
    await expect(shown.nth(i).locator(".radar-name")).toHaveText(blip.name);
    await expect(shown.nth(i).locator(".radar-says")).toHaveText(blip.says);
    await expect(shown.nth(i).getByRole("link")).toHaveAttribute("href", `/samples/${blip.id}#${blip.anchor}`);
  }
  await expect(page.locator(".radar-blip")).toHaveCount(blips.length);

  // The strip of what is read is the code's list of sources.
  await expect(page.getByRole("list", { name: HOME_LOOK.reads }).getByRole("listitem")).toHaveText(SOURCE_KINDS.map((kind) => HOME_LOOK.readKinds[kind]));

  // The status bar above the picture, which is the US sample's.
  const pictured = sample("us-meeting-notes");
  const pages = pictured.sources.used.filter((s) => !/: (App Store reviews in |Hacker News comments$)/.test(s.what)).length;
  const n = pictured.competitors.length;
  await expect(page.locator('[data-count="competitors"]')).toHaveText(`${n} ${ANSWER_VIEW.unit.competitors(n)}`);
  await expect(page.locator('[data-count="pages"]')).toHaveText(HOME_LOOK.pagesRead(pages));

  // The cells: a price change only when a sample has one, then an offer left out and a label that says what it rests on.
  const priced = reports.find((r) => priceChange(r.report));
  const offered = reports.find((r) => offerLine(r.report));
  const cells = await page.locator("[data-cell]").evaluateAll((all) => all.map((e) => e.getAttribute("data-cell")));
  expect(cells).toEqual([...(priced ? ["price"] : []), ...(offered ? ["offer"] : []), "label"]);
  const line = offerLine(offered!.report)!;
  await expect(page.locator('[data-cell="offer"] h3')).toHaveText(line.what);
  await expect(page.locator('[data-cell="offer"] .op-ui p').first()).toHaveText(line.reason);
  const labelled = (await page.locator('[data-cell="label"] a').textContent())!;
  const label = (await page.locator('[data-cell="label"] .op-badge').textContent())!;
  const from = (await page.locator('[data-cell="label"] a').getAttribute("href"))!.split("#")[0];

  // No competitor of any sample is named anywhere else on the page. The picture is a picture: its words are not text.
  const allowed = [...blips.map((b) => b.name), line.what, line.reason, labelled].join("\n");
  const text = await page.locator(".home").evaluate((e) => e.textContent ?? "");
  const count = (words: string, name: string) => words.split(name).length - 1;
  for (const name of new Set(reports.flatMap((r) => r.report.competitors.map((c) => c.name)))) expect(count(text, name), `how often the page names ${name}`).toBe(count(allowed, name));
  // And no price is written on it.
  expect(text.replace(/\$\d+ (once|a month)/g, ""), "a price typed into the page").not.toMatch(priced ? /$^/ : /[$£€₹]\s?\d/);

  // The label is the one that the sample's own list of players shows beside that name.
  await page.goto(`${from}#section-market`, { waitUntil: "networkidle" });
  await expect(page.locator("#section-market li").filter({ hasText: labelled }).first()).toContainText(label);
  expect(label).toMatch(new RegExp(`^(${REPORT_VIEW.leaderOn("")}|${REPORT_VIEW.challengerOn("")})`));
  expect(seen.outside, "requests to other hosts").toEqual([]);
  expect(seen.problems, "console errors and page errors").toEqual([]);
});

test("a blip and its dot each open the sample with the proof of that claim (RR-24)", async ({ page }) => {
  for (const blip of blips) {
    for (const way of [`[data-blip="${blip.id}"] a`, `[data-dot="${blip.id}"]`]) {
      await page.goto("/", { waitUntil: "networkidle" });
      await page.locator(`.radar ${way}`).click();
      await expect(page).toHaveURL(new RegExp(`/samples/${blip.id}#${blip.anchor}$`));
      const panel = page.getByRole("dialog");
      await expect(panel.getByRole("heading", { level: 2 })).toBeInViewport();
      await expect(panel.getByRole("heading", { level: 2 })).toContainText(blip.name);
    }
  }
  // The keyboard reaches each blip once, in order, by a name.
  await page.goto("/", { waitUntil: "networkidle" });
  const links = page.getByRole("list", { name: HOME_LOOK.radar }).getByRole("link");
  await links.first().focus();
  for (const [i, blip] of blips.entries()) {
    if (i > 0) await page.keyboard.press("Tab");
    await expect(links.nth(i)).toBeFocused();
    await expect(links.nth(i)).toHaveAccessibleName(new RegExp(blip.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  }
});

/** The names of the animations that are running on the page. */
const running = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => (a as CSSAnimation).animationName ?? "transition"));

test("with motion, the sweep turns and the blips pulse; for a visitor who asks for less, nothing moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/", { waitUntil: "networkidle" });
  const names = await running(page);
  expect(names).toContain("radar-sweep");
  expect(names.filter((n) => n === "radar-blip")).toHaveLength(blips.length);
  const angle = () => page.locator(".radar-sweep").evaluate((e) => getComputedStyle(e).transform);
  const before = await angle();
  await expect.poll(angle).not.toBe(before);
  expect(await page.locator(".radar-sweep").evaluate((e) => getComputedStyle(e).animationDuration)).toBe("8s");

  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", "/samples/uk-mtd-bookkeeping"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    expect(await page.evaluate(() => document.getAnimations().length), `animations on ${path}`).toBe(0);
    await page.locator(path === "/" ? ".op-cell" : ".ui-card").first().hover();
    expect(await page.evaluate(() => document.getAnimations().length), `animations on ${path} under the pointer`).toBe(0);
  }
});

/** Mono capitals under 11 px, anywhere on the page. */
const smallCapitals = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) && e.getClientRects().length > 0)
      .filter((e) => {
        const style = getComputedStyle(e);
        return style.fontFamily.includes("JetBrains") && style.textTransform === "uppercase" && parseFloat(style.fontSize) < 11;
      })
      .map((e) => `${e.className}: ${getComputedStyle(e).fontSize} "${e.textContent!.slice(0, 30)}"`),
  );

const look = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((e) => {
    const s = getComputedStyle(e);
    return { font: s.fontFamily.includes("JetBrains") ? "mono" : "sans", caps: s.textTransform === "uppercase", background: s.backgroundColor, radius: s.borderTopLeftRadius, shadow: s.boxShadow };
  });

for (const theme of ["light", "dark"] as const) {
  test(`the look of a report, ${theme}: paper and grid, a flat sidebar, ticked cards, a black number card and mono capitals`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/samples/us-meeting-notes", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('500 12px "JetBrains Mono"'))).toBe(true);

    const shell = await page.locator(".shell").evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).backgroundSize]);
    expect(shell).toEqual([theme === "light" ? "rgb(247, 244, 238)" : "rgb(6, 5, 4)", "32px 32px"]);
    expect(await look(page, ".ui-title")).toMatchObject({ font: "mono", caps: true });
    expect(await look(page, "#changes")).toMatchObject({ radius: "8px", shadow: "none" });
    expect(await page.locator("#changes").evaluate((e) => getComputedStyle(e).backgroundImage.split("linear-gradient").length - 1)).toBe(4);
    // The first number card is black with amber numbers, whatever the theme.
    expect((await look(page, ".stat-hero")).background).toBe("rgb(13, 10, 8)");
    expect(await page.locator(".stat-hero .stat-number").evaluate((e) => getComputedStyle(e).color)).toBe("rgb(253, 186, 116)");
    for (const selector of [".stat-label", ".stat-pill", ".meta", ".summary thead th", "#section-sources > h2"]) {
      if (info.project.name === "phone" && selector === ".summary thead th") continue;
      expect(await look(page, selector), selector).toMatchObject({ font: "mono", caps: true });
    }
    // Body text stays Inter.
    expect((await look(page, "#changes .change-row p")).font).toBe("sans");
    expect(await smallCapitals(page)).toEqual([]);

    if (info.project.name === "phone") await page.getByRole("button", { name: FRAME.menu }).click();
    const current = page.getByRole("navigation", { name: ANSWER_VIEW.jump }).locator("[aria-current]");
    expect((await look(page, "[aria-current].navi")).shadow).toContain("2px 0px 0px 0px inset");
    await expect(current).toHaveCount(1);
  });
}

test("the home page: mono for the headline, the labels, the navigation and the buttons; no mono capital under 11 px; on a phone the radar stands under the words", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "networkidle" });
  for (const selector of [".home-title", ".op-eyebrow", ".home-links a", ".home .ui-btn", ".op-status p", ".radar li a"]) expect((await look(page, selector)).font, selector).toBe("mono");
  expect((await look(page, ".home-lead")).font).toBe("sans");
  expect(await smallCapitals(page)).toEqual([]);
  const [text, radar] = await Promise.all([page.locator(".hero-text").boundingBox(), page.locator(".radar").boundingBox()]);
  if (info.project.name === "phone") {
    expect(radar!.y).toBeGreaterThanOrEqual(text!.y + text!.height);
    expect(radar!.width).toBeLessThanOrEqual(390);
  } else {
    expect(radar!.x).toBeGreaterThanOrEqual(text!.x + text!.width);
  }
  // The blips' words stay inside the radar, so that none is cut off.
  for (const item of await page.locator(".radar li").all()) {
    const box = (await item.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(radar!.x - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(radar!.x + radar!.width + 1);
  }
});

// Part D: the pictures, 1440 by 1000 on a computer and 375 wide on a phone, light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`pictures of the home page and of each sample, ${theme}`, async ({ page }, info) => {
    const phone = info.project.name === "phone";
    await page.setViewportSize(phone ? { width: 375, height: 812 } : { width: 1440, height: 1000 });
    await page.emulateMedia({ colorScheme: theme });
    const take = async (name: string, fullPage = false) =>
      page.screenshot({ path: `screenshots/rr-19/${name}-${info.project.name}-${theme}${fullPage ? "-full" : ""}.png`, fullPage, animations: "disabled" });

    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await accessible(page);
    await take("home");
    await take("home", true);

    for (const { id } of SAMPLES) {
      await page.goto(`/samples/${id}`, { waitUntil: "networkidle" });
      await expect(page.locator(".evidence")).toBeAttached();
      await expect(page.getByRole("heading", { level: 2, name: ANSWER_VIEW.summaryTitle })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await accessible(page);
      await take(id);
      await take(id, true);
    }
  });
}
