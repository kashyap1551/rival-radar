import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { PLAYCARD_VIEW as WORDS, REPORT_VIEW } from "../src/app/wording";
import { ACCESS_HEADER } from "../src/lib/access/header";
import { BATTLECARDS_USED_UP } from "../src/lib/intake/dailyCap";
import { assembleReport } from "../src/lib/report/assemble";
import { parseReportFile } from "../src/lib/report/file";
import type { RunRecord } from "../src/lib/run/types";
import type { VoiceText } from "../src/lib/voice/types";
import { E2E_ACCESS_CODE } from "../playwright.config";
import { LESSONS, readRunWithOfferAndSelling, VOICE_COUNTS } from "../tests/helpers/reportRun";
import { accessible, watch } from "./helpers";

// RR-39: battlecards. A finished full report is put into the browser's own store, and the battlecards route is answered here (page.route): no AI is asked.
// Everything in it is invented. Pictures go to screenshots/rr-39 (not committed).

const complaint = VOICE_COUNTS.topics[0].examples[0];

function made(id: string, mode: "full" | "brief" = "full"): RunRecord {
  const base = readRunWithOfferAndSelling();
  const evidence = { ...base.evidence!, lessons: LESSONS };
  // The review the complaint is quoted from, so that its quote can be checked against what was read.
  const review = { id: "r1", url: complaint.sourceUrl, text: complaint.quote, body: complaint.quote, rating: 1, date: complaint.capturedAt, source: "appstore", country: "US", signature: "r1" } as VoiceText;
  const acme = evidence.reviews!["acme.example.com"];
  evidence.reviews = { ...evidence.reviews, "acme.example.com": { ...acme, texts: [review] } };
  // An example review is labelled as the count labels it (src/lib/day0/voice.ts).
  const voice = evidence.voice!["acme.example.com"];
  const [bugs, ...others] = VOICE_COUNTS.topics;
  evidence.voice = { "acme.example.com": { ...voice, counts: [{ ...VOICE_COUNTS, topics: [{ ...bugs, examples: [{ ...complaint, text: "A 1-star App Store review that mentions bugs." }] }, ...others] }] } };
  const report = assembleReport({ ...base, evidence });
  return { ...base, id, mode, evidence, report: { ...report, mode } };
}

async function keep(page: Page, run: RunRecord) {
  await page.goto("/plans");
  await page.evaluate(
    (kept) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("rival-radar", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("runs", { keyPath: "id" });
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const write = open.result.transaction("runs", "readwrite");
          write.objectStore("runs").put(kept);
          write.oncomplete = () => resolve(open.result.close());
          write.onerror = () => reject(write.error);
        };
      }),
    run,
  );
  await page.goto(`/run/${run.id}?view=battlecards`, { waitUntil: "networkidle" });
}

type Body = { kind: "card"; competitor: string; lines: { id: string }[] } | { kind: "openings"; totals: { topic: string }[] };

const WIN = "Offer an app that saves each invoice as it is typed.";
const OBJECTION = "We already use another app.";
const ANSWER = "Try both for a week with real invoices.";
const GAP = "Shops want an app that does not lose their work.";

/** Answers the battlecards route in place of the server. */
async function answer(page: Page) {
  const asked: { kind: string; code: string | null }[] = [];
  await page.route("**/api/run/battlecards", async (route) => {
    const body = route.request().postDataJSON() as Body;
    asked.push({ kind: body.kind, code: await route.request().headerValue(ACCESS_HEADER) });
    const result =
      body.kind === "card"
        ? { win: [{ text: WIN, lineId: body.lines[0].id }], objections: [{ objection: OBJECTION, answer: ANSWER, lineId: body.lines[0].id }], dropped: 0 }
        : { found: [{ topic: body.totals[0].topic, text: GAP }], dropped: 0 };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, mode: "full", result, tokens: 100, usage: {} }) });
  });
  return asked;
}

const write = (page: Page) => page.getByRole("button", { name: WORDS.write });
const cards = (page: Page) => page.locator("#playcards");

test("battlecards are written on a click, shown with their quotes, kept with the report, and a note that one is wrong is saved", async ({ page, baseURL }, info) => {
  const seen = watch(page, baseURL!);
  await seen.start();
  const asked = await answer(page);
  await keep(page, made("cards-full"));
  await expect(cards(page)).toHaveCount(0);
  await expect(page.getByText(WORDS.help)).toBeVisible();
  await page.locator("#battlecards-code").fill(E2E_ACCESS_CODE);
  await write(page).click();

  // The click shows its result where the reader is looking.
  const heading = cards(page).getByRole("heading", { level: 2, name: WORDS.openTitle });
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  await expect(cards(page).getByText(GAP)).toBeVisible();
  const acme = cards(page).locator('[data-playcard="Acme"]');
  await expect(acme.getByRole("heading", { level: 2, name: WORDS.title("Acme") })).toBeVisible();
  await expect(acme.getByText(WORDS.complaint(15, 50, "bugs"))).toBeVisible();
  await expect(acme.getByText(`“${complaint.quote}”`).first()).toBeVisible();
  await expect(acme.getByText(WIN)).toBeVisible();
  await expect(acme.getByText(`${WORDS.youCouldSay} ${ANSWER}`)).toBeVisible();
  // Every quote has its page beside it.
  const quotes = await cards(page).locator(".p-quote").count();
  expect(quotes).toBeGreaterThan(0);
  await expect(cards(page).locator(".p-proof a[href^='https://']")).toHaveCount(quotes);
  expect(asked.every((a) => a.code === E2E_ACCESS_CODE)).toBe(true);
  expect(asked.at(-1)!.kind).toBe("openings");
  await accessible(page);
  await page.screenshot({ path: `screenshots/rr-39/${info.project.name}-written.png`, fullPage: true });

  // "This is wrong": the note is saved in this browser.
  await acme.getByRole("button", { name: new RegExp(`${WORDS.wrong}.*Acme`) }).click();
  await acme.getByLabel(WORDS.wrongLabel).fill("The price is last year's.");
  await acme.getByRole("button", { name: WORDS.wrongSave }).click();
  await expect(acme.getByText(`${WORDS.wrongSaved} The price is last year's.`)).toBeVisible();

  await page.reload({ waitUntil: "networkidle" });
  await expect(cards(page).getByText(GAP)).toBeVisible();
  await expect(cards(page).getByText(`${WORDS.wrongSaved} The price is last year's.`)).toBeVisible();
  await expect(page.getByRole("button", { name: WORDS.again })).toBeVisible();

  // They are in the downloaded report, which opens again.
  await page.goto("/run/cards-full", { waitUntil: "networkidle" });
  const [json] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: REPORT_VIEW.downloadJson }).click()]);
  const opened = parseReportFile(readFileSync(await json.path(), "utf8"));
  expect(opened.ok && opened.report.battlecards?.cards.map((c) => c.competitor)).toContain("Acme");

  expect(seen.outside).toEqual([]);
  expect(seen.problems).toEqual([]);
});

test("a day's limit is said under the button, with a sample to read instead", async ({ page }) => {
  await page.route("**/api/run/battlecards", (route) => route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ ok: false, kind: "daily_cap", message: BATTLECARDS_USED_UP }) }));
  await keep(page, made("cards-cap"));
  await page.locator("#battlecards-code").fill(E2E_ACCESS_CODE);
  await write(page).click();
  await expect(page.getByText(BATTLECARDS_USED_UP)).toBeVisible();
  await expect(write(page)).toBeEnabled();
  await expect(cards(page)).toHaveCount(0);
});

test("a free brief offers no battlecards to write", async ({ page }) => {
  await keep(page, made("cards-brief", "brief"));
  await expect(page.getByText(WORDS.help)).toHaveCount(0);
  await expect(write(page)).toHaveCount(0);
});
