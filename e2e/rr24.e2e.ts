import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ANSWER_VIEW, BRIEF_VIEW, PROOF_VIEW, REPORT_VIEW } from "../src/app/wording";
import { changesOf, statsOf } from "../src/lib/brief/screen";
import { parseReportFile } from "../src/lib/report/file";
import type { Report } from "../src/lib/report/types";
import { SECTION_VIEWS, type View } from "../src/lib/report/views";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { accessible, watch } from "./helpers";

// RR-24: a report shows one view at a time, and a claim's proof opens beside it. A click's result is where the visitor is looking: nothing has to be scrolled for. The two projects
// are the two screens the round names, 1280 by 800 and 390 by 844. On paper everything is still there.

const reports = SAMPLES.map((sample) => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(sample.id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return { id: sample.id, report: opened.report };
});
const US = reports.find((r) => r.id === "us-meeting-notes")!;

const SHOTS = "screenshots/rr-24";
const phone = (page: Page) => page.viewportSize()!.width < 1024;
const panel = (page: Page) => page.getByRole("dialog");
const shown = (page: Page) => page.locator("[data-report] .view:not(.view-off)");
const heading = (page: Page) => shown(page).locator("h1, h2").first();
const closeButton = (page: Page) => panel(page).getByRole("button", { name: phone(page) ? PROOF_VIEW.back : PROOF_VIEW.close });
const tab = (page: Page, view: (typeof SECTION_VIEWS)[number]) => page.getByRole("navigation", { name: REPORT_VIEW.contents }).locator(`a[href="?view=${view}"]`);
const anchorOf = (page: Page) => page.evaluate(() => window.location.hash);
const search = (page: Page) => page.evaluate(() => window.location.search);

async function open(page: Page, id: string, address = "") {
  await page.goto(`/samples/${id}${address}`, { waitUntil: "networkidle" });
  await expect(page.locator("[data-report]")).toBeVisible();
}

/** The panel is open on this claim, and its heading is on the screen without a scroll. */
async function proofInView(page: Page, report: Report, id: string) {
  const claim = report.claims.find((c) => c.id === id)!;
  const title = panel(page).getByRole("heading", { level: 2 });
  await expect(title, id).toBeInViewport({ ratio: 1 });
  await expect(title, id).toContainText(claim.competitor);
  await expect(panel(page).locator("blockquote").first(), id).not.toBeEmpty();
  await expect(panel(page).locator(`a[href="${claim.sourceUrl}"]`).first(), id).toBeAttached();
}

/** Clicks a claim's link, checks its proof, and closes it again. */
async function opens(page: Page, report: Report, link: Locator) {
  const id = (await link.getAttribute("href"))!.slice("#claim-".length);
  await link.click();
  await proofInView(page, report, id);
  expect(await anchorOf(page)).toBe(`#claim-${id}`);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
}

for (const { id, report } of reports) {
  test(`every claim in the evidence of ${id} opens its proof where the visitor is looking`, async ({ page, baseURL }) => {
    test.setTimeout(240_000);
    const seen = watch(page, baseURL!);
    await seen.start();
    await open(page, id);
    // Where each claim stands, by its name on the page.
    const places = await page.locator('[id^="claim-"]').evaluateAll((all) => all.map((e) => [e.id, e.closest('section[id^="section-"]')!.id.slice("section-".length)]));
    expect(places.map(([anchor]) => anchor.slice("claim-".length)).sort(), "every claim of the report has its place").toEqual(report.claims.map((c) => c.id).sort());
    let at = "";
    for (const [anchor, view] of places) {
      if (view !== at) await tab(page, (at = view) as (typeof SECTION_VIEWS)[number]).click();
      await opens(page, report, page.locator(`#${anchor} a[href="#${anchor}"]`).first());
    }
    expect(seen.problems, "console errors and page errors").toEqual([]);
  });

  test(`every claim line of the brief, the changes and the battlecards of ${id} opens its proof`, async ({ page }) => {
    test.setTimeout(240_000);
    for (const view of ["brief", "battlecards", "changes"] as View[]) {
      if (view === "changes" && changesOf(report).length === 0) continue;
      await open(page, id, `?view=${view}`);
      const links = shown(page).locator('a[href^="#claim-"]').filter({ visible: true });
      const count = await links.count();
      expect(count, `claim links in ${view}`).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) await opens(page, report, links.nth(i));
    }
  });

  test(`every menu item and number tile of ${id} shows its view's heading`, async ({ page }) => {
    await open(page, id);
    // The report's one list of parts (RR-33): the side menu holds the pages of the app only.
    const menu = async (name: string) => {
      await page.getByRole("navigation", { name: REPORT_VIEW.contents }).getByRole("link", { name: new RegExp(`^${name}`) }).click();
    };
    const items: [string, View][] = [
      [BRIEF_VIEW.battlecards, "battlecards"],
      ...(changesOf(report).length > 0 ? [[ANSWER_VIEW.changes, "changes"] as [string, View]] : []),
      [`8\\. ${REPORT_VIEW.sections.sources}`, "sources"],
      [BRIEF_VIEW.brief, "brief"],
    ];
    for (const [name, view] of items) {
      // From the bottom of the view before.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await menu(name);
      await expect.poll(() => search(page)).toBe(`?view=${view}`);
      await expect(heading(page), name).toBeInViewport({ ratio: 1 });
      await expect(heading(page), name).toBeFocused();
    }
    const to = { price_changes: "changes", competitors: "battlecards", sources: "sources", reviews: "voice" } as const;
    for (const stat of statsOf(report)) {
      await open(page, id);
      await page.locator(`[data-stat="${stat.id}"] a`).click();
      await expect.poll(() => search(page)).toBe(`?view=${to[stat.id]}`);
      await expect(heading(page), stat.id).toBeInViewport({ ratio: 1 });
      await expect(heading(page), stat.id).toBeFocused();
    }
    for (const view of SECTION_VIEWS) {
      await tab(page, view).click();
      await expect(heading(page), view).toBeInViewport({ ratio: 1 });
      await expect(heading(page), view).toContainText(REPORT_VIEW.sections[view]);
    }
  });
}

test("the address follows the view, Back returns to the one before, and old links still work", async ({ page }) => {
  const { id, report } = US;
  await open(page, id);
  await expect(shown(page).locator("h1")).toBeVisible();
  await tab(page, "pricing").click();
  await expect.poll(() => search(page)).toBe("?view=pricing");
  // Next and Previous, under a section.
  await page.getByRole("link", { name: `${PROOF_VIEW.next}: ${REPORT_VIEW.sections.offer}` }).click();
  await expect.poll(() => search(page)).toBe("?view=offer");
  await expect(heading(page)).toBeInViewport({ ratio: 1 });
  await page.goBack();
  await expect.poll(() => search(page)).toBe("?view=pricing");
  await expect(heading(page)).toContainText(REPORT_VIEW.sections.pricing);
  await expect(heading(page)).toBeInViewport({ ratio: 1 });
  await page.goBack();
  await expect.poll(() => search(page)).toBe("");
  await expect(shown(page).locator("h1")).toBeInViewport();

  // A link opens its view; a link of the old long page opens the view that holds its part.
  await open(page, id, "?view=voice");
  await expect(heading(page)).toContainText(REPORT_VIEW.sections.voice);
  await open(page, id, "#section-pricing");
  await expect(heading(page)).toContainText(REPORT_VIEW.sections.pricing);
  await expect(heading(page)).toBeInViewport();
  await expect.poll(() => search(page)).toBe("?view=pricing");
  const lesson = report.lessons[report.lessons.length - 1];
  await open(page, id, `#lesson-${lesson.id}`);
  await expect(page.locator(`#lesson-${lesson.id}`)).toBeInViewport();

  // A link to a claim opens the report with its proof open; closing it leaves the report.
  const claim = report.claims[10];
  await open(page, id, `#claim-${claim.id}`);
  await proofInView(page, report, claim.id);
  await closeButton(page).click();
  await expect(panel(page)).toHaveCount(0);
  expect(await anchorOf(page)).toBe("");
  await expect(page).toHaveURL(new RegExp(`/samples/${id}`));
});

test("the proof closes by its button, Escape and Back, with the focus back on the claim; Up and Down move along the list", async ({ page }) => {
  const { id, report } = US;
  await open(page, id, "?view=positioning");
  const links = page.locator('#section-positioning a[href^="#claim-"]');
  const link = links.nth(3);
  const claimId = (await link.getAttribute("href"))!.slice("#claim-".length);
  for (const close of [() => closeButton(page).click(), () => page.keyboard.press("Escape"), () => page.goBack()]) {
    await link.click();
    await proofInView(page, report, claimId);
    await close();
    await expect(panel(page)).toHaveCount(0);
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();
    expect(await anchorOf(page)).toBe("");
    expect(await search(page)).toBe("?view=positioning");
  }

  const hrefs = await links.evaluateAll((all) => [...new Set(all.map((a) => a.getAttribute("href")!))]);
  const at = hrefs.indexOf(`#claim-${claimId}`);
  await link.click();
  // The keys are the panel's once it has the focus.
  await expect(panel(page).getByRole("heading", { level: 2 })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => anchorOf(page)).toBe(hrefs[at + 1]);
  await proofInView(page, report, hrefs[at + 1].slice("#claim-".length));
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => anchorOf(page)).toBe(hrefs[at - 1]);
  await panel(page).getByRole("button", { name: PROOF_VIEW.next }).click();
  await expect.poll(() => anchorOf(page)).toBe(hrefs[at]);
  // One step back closes it, however many claims were looked at.
  await page.goBack();
  await expect(panel(page)).toHaveCount(0);
  await expect(link).toBeFocused();
});

test("on a computer the proof stands beside the report; on a phone it is the whole screen", async ({ page }) => {
  await open(page, US.id, "?view=pricing");
  const link = page.locator('#section-pricing a[href^="#claim-"]').first();
  await link.click();
  const box = (await panel(page).boundingBox())!;
  const view = page.viewportSize()!;
  if (phone(page)) {
    expect([box.x, box.y, box.width, box.height].map(Math.round)).toEqual([0, 0, view.width, view.height]);
    await expect(panel(page).getByRole("button", { name: PROOF_VIEW.back })).toBeInViewport({ ratio: 1 });
    await expect(panel(page)).toHaveAttribute("aria-modal", "true");
  } else {
    expect(Math.round(box.width)).toBe(420);
    expect(Math.round(box.x + box.width)).toBe(view.width);
    await expect(link).toBeInViewport();
    await expect(link).toHaveAttribute("data-proof-shown", "");
    const claim = (await link.boundingBox())!;
    expect(claim.x + claim.width, "the claim is not under the panel").toBeLessThanOrEqual(box.x);
  }
});

for (const theme of ["light", "dark"] as const) {
  test(`the views and the proof read well in ${theme}, and nothing moves for a visitor who asks for less`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: theme });
    const moving = () => page.evaluate(() => document.getAnimations().map((a) => `${(a as CSSAnimation).animationName} ${a.effect!.getTiming().duration}`));
    await open(page, US.id);
    await accessible(page);
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-brief-${theme}.png` });
    expect(await moving(), "the first view is simply there").toEqual([]);
    await tab(page, "pricing").click();
    // The fade: 150 ms (RR-33).
    await expect.poll(moving).toEqual(["view-in 150"]);
    await accessible(page);
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-pricing-${theme}.png` });
    await page.locator('#section-pricing a[href^="#claim-"]').first().click();
    await expect(panel(page)).toBeVisible();
    await accessible(page);
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-proof-${theme}.png` });

    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await open(page, US.id);
    await tab(page, "voice").click();
    await expect(heading(page)).toContainText(REPORT_VIEW.sections.voice);
    expect(await moving()).toEqual([]);
  });
}

for (const { id, report } of reports) {
  test(`the printed ${id} holds all eight sections and every claim with its words and source under it`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "print has one size, whatever the screen is");
    // From a view that shows little of it, with a proof open.
    await open(page, id, "?view=voice#claim-c001");
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await expect(panel(page)).toBeHidden();
    for (const view of SECTION_VIEWS) await expect(page.locator(`#section-${view} > h2`), view).toBeVisible();
    const printed = await page.locator("[data-proof]").evaluateAll((all) =>
      all.flatMap((e) => {
        const seen = (x: Element | null) => Boolean(x && x.getClientRects().length > 0);
        const quotes = [...e.querySelectorAll("blockquote")];
        const links = [...e.querySelectorAll("a")];
        return seen(e) && quotes.every(seen) && quotes.length > 0 ? [{ id: e.getAttribute("data-proof")!, quote: quotes[quotes.length - 1].innerText, sources: links.filter(seen).map((a) => a.getAttribute("href")!) }] : [];
      }),
    );
    const missing = report.claims.filter((claim) => {
      // A quote over 300 characters is cut on paper and ends with a mark (RR-14b).
      const words = claim.quote.replace(/\s+/g, " ").trim();
      return !printed.some((p) => p.id === claim.id && p.sources.includes(claim.sourceUrl) && words.startsWith(p.quote.replace(/\s+/g, " ").replace(/…$/, "").trim()));
    });
    expect(missing.map((c) => c.id), "claims without their proof on paper").toEqual([]);
  });
}
