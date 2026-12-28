import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { VIEWS } from "../src/lib/report/views";
import { sampleFile } from "../src/lib/samples/list";

// Every sentence a visitor can see in a sample report (RR-89): each view, with every fold opened. A sentence whose words are saved in the sample (a page's quote, a review, or a
// sentence an AI wrote when the sample was made) is evidence and is left as it is; the others are written by code, and those are held to a longest length.

const plain = (text: string) => text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
const bare = (text: string) => plain(text).replace(/^["'(]+|["')….]+$/g, "");

const stringsIn = (value: unknown): string[] =>
  typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(stringsIn) : value && typeof value === "object" ? Object.values(value).flatMap(stringsIn) : [];

export type Sentence = { text: string; view: string; own: string };

/** What code itself says in a sentence: a long quotation and any long run of saved words stand as "…", since neither can be shortened. */
export const ownWords = (text: string, saved: readonly string[]) => saved.reduce((left, words) => left.split(words).join("…"), plain(text.replace(/“[^“”]{40,}”/g, "“…”")));

export async function codeSentences(page: Page, sample: string): Promise<Sentence[]> {
  const report = JSON.parse(readFileSync(`public${sampleFile(sample)}`, "utf8"));
  const whole = stringsIn(report).map(plain);
  // The longest first, so that a quote is taken out whole and not in pieces.
  const long = whole.filter((s) => s.length >= 40).sort((a, b) => b.length - a.length);
  const found = new Map<string, Sentence>();
  for (const view of VIEWS) {
    await page.goto(`/samples/${sample}?view=${view}`);
    await page.locator("h1").first().waitFor();
    await page.waitForLoadState("networkidle");
    const text = await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      return (document.querySelector("main") ?? document.body).innerText;
    });
    for (const line of text.split(/[\n\t]+/)) {
      for (const part of line.split(/(?<=[.!?]["”']?)\s+(?=["“'(]?[A-Z₹£$0-9])/)) {
        const sentence = part.replace(/\s+/g, " ").trim();
        // An AI's saved sentence may stand after a company's name ("Avoma: The description … changed"): that is still the saved sentence.
        const saidAfterName = sentence.replace(/^[^:“"]{2,40}: /, "");
        // The end of a saved quotation may be followed by a note of code's on the same line: only the note is code's.
        const quotedThen = /^(.{20,}?)["”] ([^"“”]{3,60})$/.exec(sentence);
        if (quotedThen && whole.some((s) => s.includes(bare(quotedThen[1])))) continue;
        if (!sentence || found.has(sentence) || whole.some((s) => s.includes(bare(sentence)) || s.includes(bare(saidAfterName)))) continue;
        found.set(sentence, { text: sentence, view, own: ownWords(sentence, long) });
      }
    }
  }
  return [...found.values()];
}
