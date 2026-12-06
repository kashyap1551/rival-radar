import { expect, test } from "@playwright/test";
import { HOME, UI } from "../src/app/wording";
import { accessible, watch } from "./helpers";

// Screenshots go to screenshots/rr-00/ (not kept in git).

const BACKGROUND = { light: "rgb(246, 247, 249)", dark: "rgb(14, 16, 20)" } as const;

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: the home page shows the name and what the product does`, async ({ page, baseURL }, info) => {
    await page.emulateMedia({ colorScheme: theme });
    const seen = watch(page, baseURL!);
    await seen.start();

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveTitle(UI.title);
    await expect(page.getByRole("heading", { level: 1, name: UI.title })).toBeVisible();
    await expect(page.getByText(HOME.headline, { exact: true })).toBeVisible();
    await expect(page.getByText(HOME.lead, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(BACKGROUND[theme]);
    await accessible(page);
    await page.screenshot({ path: `screenshots/rr-00/home-${info.project.name}-${theme}.png`, fullPage: true });

    expect(seen.outside, "requests to other hosts").toEqual([]);
    expect(seen.problems, "console errors and page errors").toEqual([]);
  });
}
