import { expect, test } from "@playwright/test";
import { SAMPLES } from "../src/lib/samples/list";
import { codeSentences } from "./sentenceKit";

// RR-89: no sentence that code writes for the three samples is longer than this, on any view. Pages' quotes, reviews and the AI's saved sentences are evidence and are not counted;
// a long quotation inside a sentence of code's counts as one "…", since it cannot be shortened. On the screen only: paper keeps a few long lines that its pages have no room to split.

const LONGEST = 130;

for (const sample of SAMPLES) {
  test(`${sample.id}: every sentence that code writes is at most ${LONGEST} characters`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "the words are the same on a phone");
    test.setTimeout(240_000);
    const sentences = await codeSentences(page, sample.id);
    // The check reads something: a page that did not load would pass it empty.
    expect(sentences.length).toBeGreaterThan(200);
    expect(sentences.filter((s) => s.own.length > LONGEST).map((s) => `${s.own.length} characters on ?view=${s.view}: ${s.text}`)).toEqual([]);
  });
}
