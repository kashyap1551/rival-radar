import { expect, test } from "@playwright/test";
import { FRAME, MAP_VIEW, REPORT_VIEW, START } from "../src/app/wording";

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
