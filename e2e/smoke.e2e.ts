import { expect, test } from "@playwright/test";
import { HOME, UI } from "../src/app/wording";
import { accessible, watch } from "./helpers";

// Screenshots go to screenshots/rr-00/ (not kept in git).

// "Operator" (RR-19): the home page is black whatever the visitor's setting; every other page follows it, on warm paper in light and near black in dark.
const HOME_BACKGROUND = "rgb(5, 4, 3)";
const PAPER = { light: "rgb(247, 244, 238)", dark: "rgb(6, 5, 4)" } as const;

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: the home page shows the name and what the product does`, async ({ page, baseURL }, info) => {
    await page.emulateMedia({ colorScheme: theme });
    const seen = watch(page, baseURL!);
    await seen.start();

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveTitle(UI.title);
    await expect(page.getByText(UI.title, { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: HOME.headline })).toBeVisible();
    await expect(page.getByText(HOME.lead, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(HOME_BACKGROUND);
    await accessible(page);
    await page.screenshot({ path: `screenshots/rr-00/home-${info.project.name}-${theme}.png`, fullPage: true });

    await page.goto("/start", { waitUntil: "networkidle" });
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(PAPER[theme]);

    expect(seen.outside, "requests to other hosts").toEqual([]);
    expect(seen.problems, "console errors and page errors").toEqual([]);
  });
}
