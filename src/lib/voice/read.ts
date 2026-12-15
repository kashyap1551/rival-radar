import { reviewTexts, commentTexts } from "../day0/voice";
import type { SavedText } from "../day0/types";
import type { Country } from "../report/types";
import { reviewsPageUrl, type AppStoreClient, type Review } from "../sources/appstore";
import type { HnClient } from "../sources/hn";
import { cutAtWord } from "../day0/text";
import { categoryWords, isAboutProduct } from "./about";
import { NO_APP_TEXT, type AppUsed, type NoApp, type VoiceRead, type VoiceText } from "./types";

// Reading what customers say (RR-04, part D2 and D3): up to 100 App Store reviews for a competitor across the chosen countries, newest first,
// and up to 50 Hacker News comments from the last two years that name the product. Names are never read; links, addresses and numbers
// that could point at a person are taken out before anything is saved (src/lib/day0/redact.ts).

export const MAX_REVIEWS = 100;
export const MAX_COMMENTS = 50;
/** A text longer than this is cut at a word before it is saved and signed, so that what is signed is what is tagged and quoted. */
export const MAX_TEXT_CHARS = 1_500;
export const COMMENT_YEARS = 2;

export type VoiceTarget = { product: string; company: string; domain: string };

/** `idea` and `audience` (the competitor's own audience fact) give the words for what the product does, which tell a comment about it from one that only uses its name. */
export type VoiceReadInput = VoiceTarget & { countries: readonly Country[]; now: Date; idea?: string; audience?: string };
export type VoiceReadDeps = { appStore: Pick<AppStoreClient, "findApp" | "readReviews">; hn: Pick<HnClient, "findMentions"> };

export type TextsRead = {
  apps: AppUsed[];
  noApp: NoApp[];
  reviews: (SavedText & { country: Country })[];
  /** `offTopic`: code found that the comment is not about the product (src/lib/voice/about.ts). It is counted as read and never sent to the AI. */
  comments: (SavedText & { offTopic?: true })[];
  notes: string[];
};

const shorten = (text: SavedText): SavedText => (text.text.length <= MAX_TEXT_CHARS && text.body.length <= MAX_TEXT_CHARS ? text : { ...text, text: cutAtWord(text.text, MAX_TEXT_CHARS), body: cutAtWord(text.body, MAX_TEXT_CHARS) });

const newestFirst = (a: { date: string }, b: { date: string }) => Date.parse(b.date) - Date.parse(a.date) || b.date.localeCompare(a.date);

export const appUnavailable = (country: Country, reason: string) => `The App Store search did not answer for ${country}: ${reason}.`;

export async function readTexts(input: VoiceReadInput, deps: VoiceReadDeps): Promise<TextsRead> {
  const out: TextsRead = { apps: [], noApp: [], reviews: [], comments: [], notes: [] };
  const target = { name: input.product, domain: input.domain, company: input.company };

  const found: { country: Country; review: Review; app: AppUsed }[] = [];
  for (const country of input.countries) {
    const search = await deps.appStore.findApp(target, country);
    if (search.status === "unavailable") {
      out.notes.push(appUnavailable(country, search.reason));
      continue;
    }
    if (search.status === "not_found") {
      out.noApp.push({ country, reason: NO_APP_TEXT, considered: search.considered });
      continue;
    }
    const { id, name, seller } = search.app;
    const read = await deps.appStore.readReviews(id, country, MAX_REVIEWS);
    if (read.problem) out.notes.push(`${name} (${country}): ${read.problem}.`);
    const app: AppUsed = { country, id, name, seller, matchedBy: search.matchedBy, reviewsUrl: reviewsPageUrl(country, id), read: read.reviews.length };
    out.apps.push(app);
    if (read.reviews.length === 0 && !read.problem) out.notes.push(`${name} (${country}) has no reviews in the ${country} store.`);
    for (const review of read.reviews) found.push({ country, review, app });
  }

  // The newest across the chosen countries; each review keeps the address of its own country's page.
  const newest = found.sort((a, b) => newestFirst(a.review, b.review)).slice(0, MAX_REVIEWS);
  for (const country of input.countries) {
    const mine = newest.filter((f) => f.country === country);
    if (mine.length === 0) continue;
    const texts = reviewTexts(mine[0].app.id, country, mine.map((f) => f.review));
    out.reviews.push(...texts.map((text) => ({ ...shorten(text), country })));
  }
  out.reviews.sort(newestFirst);
  for (const app of out.apps) app.read = out.reviews.filter((r) => r.url.startsWith(app.reviewsUrl)).length;

  const from = new Date(input.now);
  from.setUTCFullYear(from.getUTCFullYear() - COMMENT_YEARS);
  const mentions = await deps.hn.findMentions({ name: input.product, domain: input.domain }, { from, to: input.now, max: MAX_COMMENTS, kind: "comment" });
  out.notes.push(...mentions.problems.map((reason) => `Hacker News: ${reason}.`));
  // Told from the words as they were written, before links and names are taken out of what is saved.
  const product = { name: input.product, domain: input.domain, company: input.company };
  const words = categoryWords(input.idea ?? "", input.audience ?? "", product);
  // The route that reads for a report always gives the idea. The earlier checks of the voice step (src/lib/eval/voice.ts) give none, and read as they did.
  const offTopic = new Set(input.idea === undefined ? [] : mentions.items.filter((item) => !isAboutProduct(item, product, words)).map((item) => `hn-${item.id}`));
  out.comments = commentTexts(mentions.items)
    .map((text) => ({ ...shorten(text), ...(offTopic.has(text.id) ? { offTopic: true as const } : {}) }))
    .sort(newestFirst);
  return out;
}

/** What the reading route answers with: the texts as read, each given its signature by `sign` (the reading route signs; a check that has no server leaves it empty). */
export function toVoiceRead(target: { competitor: string; domain: string }, read: TextsRead, sign: (text: SavedText) => string): VoiceRead {
  const withSignature = (text: SavedText, source: VoiceText["source"], country: VoiceText["country"]): VoiceText => ({ ...text, source, country, signature: sign(text) });
  return {
    competitor: target.competitor,
    domain: target.domain,
    apps: read.apps,
    noApp: read.noApp,
    texts: [...read.reviews.map(({ country, ...text }) => withSignature(text, "appstore", country)), ...read.comments.map((text) => withSignature(text, "hn", null))],
    notes: read.notes,
  };
}
