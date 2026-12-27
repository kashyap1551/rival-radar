import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { ANSWER_VIEW, HOME_LOOK, REPORT_VIEW, UNKNOWN_VIEW } from "../src/app/wording";
import { parseReportFile } from "../src/lib/report/file";
import { SOURCE_KINDS } from "../src/lib/report/sourceKinds";
import type { Change, Report } from "../src/lib/report/types";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { accessible, watch } from "./helpers";

// RR-19, then RR-33. The zero-tolerance gate: every name, cell and count on the home page is worked out here again from the saved files, without the code that the page uses, and the page must show
// exactly that and no other competitor's name. Then the motion, with and without a visitor who asks for less; and the pictures of part D (screenshots/rr-19, not committed). The look of the pages
// is checked in e2e/rr33.e2e.ts.

const sample = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const reports = SAMPLES.map(({ id }) => ({ id, report: sample(id) }));

const newest = (changes: Change[]) => [...changes].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt) || b.before.capturedAt.localeCompare(a.before.capturedAt) || a.id.localeCompare(b.id))[0];
const priceChange = (report: Report) => newest(report.pricing.flatMap((p) => p.priceMoves).filter((c) => c.field === "price"));
const offerLine = (report: Report) => report.sources.couldNotRead.find((n) => n.what.startsWith("Price changes of ") && n.reason.includes("words show a discount or an offer"));

/** The piece of the pictured sample that the home page shows beside its headline (RR-33): its newest price change, else its newest change of a headline, else of an audience, whose words are short enough to show whole. */
const piece = (() => {
  const { report } = reports.find((r) => r.id === "us-meeting-notes")!;
  const fits = (c: Change) => c.quote.length <= 140 && c.before.quote.length <= 140;
  const price = newest(report.pricing.flatMap((p) => p.priceMoves).filter((c) => c.field === "price" && fits(c)));
  const headline = newest(report.positioning.flatMap((p) => p.changes).filter((c) => c.field === "headline" && fits(c)));
  const audience = newest(report.positioning.flatMap((p) => p.changes).filter((c) => c.field === "audience" && fits(c)));
  const change = price ?? headline ?? audience;
  return { id: "us-meeting-notes", change, domain: report.competitors.find((c) => c.name === change.competitor)!.domain };
})();

test("every piece, cell and count on the home page is what the saved samples hold, and no other name is there", async ({ page, baseURL }) => {
  const seen = watch(page, baseURL!);
  await seen.start();
  await page.goto("/", { waitUntil: "networkidle" });

  // The piece beside the headline: the change, its old and new words and where they were read, as the saved sample holds them.
  const shown = page.locator("[data-piece]");
  await expect(shown).toHaveCount(1);
  await expect(shown).toHaveAttribute("data-piece", piece.change.id);
  await expect(shown.locator(".piece-pair dd")).toHaveText([piece.change.before.quote, piece.change.quote]);
  await expect(shown.locator(".piece-source .as-written")).toHaveText(piece.domain);
  await expect(shown.getByRole("link")).toHaveAttribute("href", `/samples/${piece.id}`);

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
  await expect(page.locator('[data-cell="offer"] .home-ui p').first()).toHaveText(line.reason);
  const labelled = (await page.locator('[data-cell="label"] a').textContent())!;
  const label = (await page.locator('[data-cell="label"] .home-badge').textContent())!;
  const from = (await page.locator('[data-cell="label"] a').getAttribute("href"))!.split("#")[0];

  // No competitor of any sample is named anywhere else on the page. The picture is a picture: its words are not text.
  const allowed = [piece.change.competitor, line.what, line.reason, labelled].join("\n");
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

test("the piece opens its sample report, and that report holds the claim the piece shows (RR-33)", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const link = page.locator("[data-piece]").getByRole("link", { name: HOME_LOOK.openSample });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/samples/${piece.id}$`));
  await expect(page.locator("[data-report]")).toBeVisible();
  await expect(page.locator(`#changes a[href="#claim-${piece.change.id}"]`)).toHaveCount(1);
});

test("nothing on the home page moves, with motion allowed or not (RR-33)", async ({ page }) => {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    for (const path of ["/", "/samples/uk-mtd-bookkeeping"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a as CSSAnimation).animationName).length), `animations on ${path} (${reducedMotion})`).toBe(0);
    }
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
      await expect(page.getByRole("heading", { level: 2, name: UNKNOWN_VIEW.title }).first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await accessible(page);
      await take(id);
      await take(id, true);
    }
  });
}
