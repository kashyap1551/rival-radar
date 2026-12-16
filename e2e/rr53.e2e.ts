import { expect, test } from "@playwright/test";
import { FRAME, MAP_VIEW, REPORT_VIEW, START, VOICE_VIEW } from "../src/app/wording";

// RR-53: the fixes of the second half of the walk, in a real browser on the saved US sample (no network: the pages are the saved files).

const US = "/samples/us-meeting-notes";

test("the start page shows an example of an idea under the box", async ({ page }) => {
  await page.goto("/start", { waitUntil: "networkidle" });
  await expect(page.locator("#idea-help")).toHaveText(START.ideaHelp);
  await expect(page.locator("#idea-help")).toContainText("For example: an app that turns sales calls into meeting notes");
});

test("the side menu and the start page call what is made a report", async ({ page }, info) => {
  await page.goto(US + "?view=brief", { waitUntil: "networkidle" });
  if (info.project.name === "phone") await page.getByRole("button", { name: FRAME.menu }).click();
  await page.getByRole("navigation", { name: FRAME.nav }).getByRole("link", { name: FRAME.newReport }).click();
  await expect(page.getByRole("heading", { level: 1, name: START.title })).toBeVisible();
  expect(FRAME.newReport.split(" ")[1]).toBe(START.title.split(" ")[2]);
});

test("the list of parts says where the numbered sections begin, and the map has a name of its own", async ({ page }) => {
  await page.goto(US + "?view=map", { waitUntil: "networkidle" });
  const parts = page.getByRole("navigation", { name: REPORT_VIEW.contents });
  await expect(parts.getByRole("link", { name: MAP_VIEW.title })).toHaveAttribute("aria-current", "page");
  await expect(parts.getByRole("link", { name: "Market map" })).toHaveCount(0);
  const numbered = parts.getByRole("link", { name: /^\d\. / });
  await expect(numbered).toHaveCount(8);
  // The first numbered part has a line before it; no other part has.
  const lines = await parts.locator("li").evaluateAll((items) => items.map((li) => getComputedStyle(li).borderLeftWidth));
  expect(lines.filter((width) => width !== "0px")).toEqual(["1px"]);
  expect(await parts.locator("li").nth(lines.findIndex((width) => width !== "0px")).innerText()).toMatch(/^1\. /);
});

test("customer voice names its links by what they open, keeps the address as the title, and prints the address", async ({ page }) => {
  await page.goto(US + "?view=voice", { waitUntil: "networkidle" });
  const section = page.locator("#section-voice");
  const links = section.locator('a[target="_blank"]');
  const count = await links.count();
  expect(count, "the voice view has many links to originals").toBeGreaterThan(20);
  const texts = await links.evaluateAll((all) => all.map((a) => ({ shown: (a as HTMLElement).innerText.trim(), href: a.getAttribute("href"), title: a.getAttribute("title") })));
  const allowed = [VOICE_VIEW.openText.appstore, VOICE_VIEW.openText.hn, VOICE_VIEW.openApp];
  for (const link of texts) {
    expect(allowed, `a link shows ${link.shown}`).toContain(link.shown);
    expect(link.title, "the address is the title").toBe(link.href);
  }
  // No web address is drawn on the screen: not in a link, and not beside it.
  expect(await section.innerText()).not.toContain("https://");
  // On paper nothing can be clicked, so the address is printed and the short words are not.
  await page.emulateMedia({ media: "print" });
  const printed = await links.first().innerText();
  expect(printed.trim()).toBe(texts[0].href);
});

for (const id of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
  test(`${id}: the offer grid fits its box on a computer, and a dash stands level with "Listed"`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "a phone stacks the grid, and has its own check below");
    await page.goto(`/samples/${id}?view=offer`, { waitUntil: "networkidle" });
    const box = page.locator(".offer-grid");
    const widths = await box.evaluate((e) => ({ client: e.clientWidth, scroll: e.scrollWidth }));
    expect(widths.scroll, "no column is cut off").toBeLessThanOrEqual(widths.client);
    // Every cell's own content is centred in its row: the dash and "Listed" share one line.
    const off = await page.locator(".offer-grid tbody tr").evaluateAll((rows) =>
      rows.slice(0, 12).flatMap((row) => {
        const mid = (e: Element) => e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2;
        return [...row.querySelectorAll("td")].map((td) => Math.abs(mid(td.querySelector("a.claim-cell, [aria-hidden]")!) - mid(row)));
      }),
    );
    expect(Math.max(...off), "content is level with the middle of its row").toBeLessThan(4);
  });
}

test("on a phone the competitor's name stands level with its cell in the offer list", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "only the phone stacks the grid");
  await page.goto(`${US}?view=offer`, { waitUntil: "networkidle" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  const tops = await page.locator(".offer-grid tbody tr").first().locator("td").evaluateAll((cells) =>
    cells.map((td) => {
      const content = td.querySelector("a.claim-cell, [aria-hidden]")!.getBoundingClientRect();
      return { label: getComputedStyle(td, "::before").alignSelf, cell: td.getBoundingClientRect().height, contentMid: content.top + content.height / 2 - td.getBoundingClientRect().top };
    }),
  );
  for (const t of tops) expect(Math.abs(t.contentMid - t.cell / 2), "the cell's content is in the middle of the cell").toBeLessThan(4);
});

test("what a reading is stands under the heading of a part that has a mark, and not in a part that has none", async ({ page }) => {
  // The US sample's pricing and positioning have marks ("Reading"); its voice and sources have none.
  for (const view of ["positioning", "pricing", "offer", "selling", "market"]) {
    await page.goto(`${US}?view=${view}`, { waitUntil: "networkidle" });
    const section = page.locator(`#section-${view}`);
    const marks = await section.locator("[data-reading]").evaluateAll((all) => all.filter((e) => (e as HTMLElement).offsetParent !== null).length);
    const help = section.locator(".reading-help");
    if (marks > 0) {
      await expect(help, `${view} has ${marks} mark(s), so it says what a reading is`).toBeVisible();
      await expect(help).toHaveText(REPORT_VIEW.readingHelp);
      // It comes before the first mark.
      const before = await page.evaluate((v) => {
        const sec = document.querySelector(`#section-${v}`)!;
        const note = sec.querySelector(".reading-help")!;
        const mark = [...sec.querySelectorAll("[data-reading]")].find((e) => (e as HTMLElement).offsetParent !== null)!;
        return Boolean(note.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING);
      }, view);
      expect(before, `${view}: the sentence stands before the first mark`).toBe(true);
    } else {
      await expect(help, `${view} has no mark, so nothing to explain`).toBeHidden();
    }
    // It is no longer repeated at the foot.
    await expect(page.getByText(REPORT_VIEW.readingHelp).filter({ visible: true })).toHaveCount(marks > 0 ? 1 : 0);
  }
  let seen = 0;
  for (const view of ["positioning", "pricing", "offer", "selling", "market"]) {
    await page.goto(`${US}?view=${view}`, { waitUntil: "networkidle" });
    seen += await page.locator(`#section-${view} [data-reading]`).count();
  }
  expect(seen, "the sample has marks to explain").toBeGreaterThan(0);
});
