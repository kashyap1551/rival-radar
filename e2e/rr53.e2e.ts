import { expect, test } from "@playwright/test";
import { FRAME, START } from "../src/app/wording";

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
