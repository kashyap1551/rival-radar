import { namesTopic } from "../brief/topicWords";
import { containsQuote, isLongEnough } from "../evidence/verify";
import { HN_MIN_ABOUT, SENTIMENTS, TOPICS, type Claim, type Sentiment, type TaggingAnswer, type VoiceCounts } from "../report/types";
import { reviewsPageUrl, type Review } from "../sources/appstore";
import type { HnItem } from "../sources/hn";
import { redact } from "./redact";
import { excerptAround, quoteFrom } from "./text";
import type { SavedText, Source, Tag } from "./types";

// Customer voice. The AI only tags each text; every number here is counted by this code.

export function reviewTexts(appId: number, country: string, reviews: Review[]): SavedText[] {
  return reviews.map((review) => {
    const title = redact(review.title);
    const body = redact(review.text);
    return {
      id: `review-${review.id}`,
      // The feed has no address for one review; the part after # keeps each one's text apart.
      url: `${reviewsPageUrl(country, appId)}#review-${review.id}`,
      text: [title, body].filter(Boolean).join("\n"),
      body,
      rating: review.rating,
      date: review.date,
    };
  });
}

export function commentTexts(items: HnItem[]): SavedText[] {
  return items.map((item) => {
    const text = redact(item.text);
    return { id: `hn-${item.id}`, url: item.url, text, body: text, rating: null, date: item.date };
  });
}

export function batchesOf<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

/** The AI numbers its tags like the texts it was given. A number that was not given, or given twice, counts for nothing. */
export function readTags(answer: TaggingAnswer, batch: readonly SavedText[]): Tag[] {
  const tags = new Map<string, Tag>();
  for (const item of answer.items) {
    const text = batch[item.n - 1];
    if (!text || tags.has(text.id)) continue;
    tags.set(text.id, { textId: text.id, topics: item.topics.length > 0 ? item.topics : ["other"], sentiment: item.sentiment, about: item.about });
  }
  return [...tags.values()];
}

const MAX_EXAMPLE = 200;
const sentimentRank: Record<Sentiment, number> = { negative: 0, mixed: 1, positive: 2 };

function exampleQuote(text: SavedText, source: Source, competitor: string): string {
  if (source === "hn") return excerptAround(text.body, competitor, MAX_EXAMPLE);
  const fromBody = quoteFrom(text.body, MAX_EXAMPLE);
  return isLongEnough(fromBody) ? fromBody : quoteFrom(text.text, MAX_EXAMPLE);
}

/**
 * `notSent`: the ids of texts that were read but never sent to the AI because only the newest are tagged (RR-05, answer 3). They are not "untagged":
 * nothing went wrong with them. `offTopic` (RR-14): the ids of comments that code set aside as about something else; they count in `notAbout`.
 * With fewer than 5 Hacker News comments about the product, no topic is counted.
 */
export function countVoice(source: Source, competitor: string, read: readonly SavedText[], tags: readonly Tag[], capturedAt: string, notSent: ReadonlySet<string> = new Set(), offTopic: ReadonlySet<string> = new Set()): VoiceCounts {
  const tagOf = new Map(tags.map((tag) => [tag.textId, tag]));
  const notTagged = read.filter((text) => notSent.has(text.id)).length;
  const tagged = read.flatMap((text) => {
    const tag = tagOf.get(text.id);
    return tag?.about ? [{ text, tag }] : [];
  });
  const byCode = read.filter((text) => offTopic.has(text.id)).length;
  const untagged = read.filter((text) => !tagOf.has(text.id) && !notSent.has(text.id) && !offTopic.has(text.id)).length;
  const sentiments = Object.fromEntries(SENTIMENTS.map((s) => [s, tagged.filter((t) => t.tag.sentiment === s).length])) as Record<Sentiment, number>;

  const tooFew = source === "hn" && tagged.length < HN_MIN_ABOUT;
  const topics = TOPICS.flatMap((topic) => {
    const matching = tooFew ? [] : tagged.filter((t) => t.tag.topics.includes(topic));
    if (matching.length === 0) return [];
    const readable = (text: SavedText) => (text.body.length >= 30 && text.body.length <= 600 ? 0 : 1);
    // Of two texts alike in tone and length, the one whose own words name the topic is the better example (RR-76).
    const plain = (text: SavedText) => (namesTopic(topic, exampleQuote(text, source, competitor)) ? 0 : 1);
    const examples: Claim[] = [...matching]
      .sort((a, b) => sentimentRank[a.tag.sentiment] - sentimentRank[b.tag.sentiment] || readable(a.text) - readable(b.text) || plain(a.text) - plain(b.text) || b.text.date.localeCompare(a.text.date))
      .map(({ text }) => ({
        id: `${text.id}/${topic}`,
        text: source === "appstore" ? `A ${text.rating}-star App Store review that mentions ${topic}.` : `A Hacker News comment that mentions ${topic}.`,
        competitor,
        sourceUrl: text.url,
        quote: exampleQuote(text, source, competitor),
        capturedAt,
        kind: "fact" as const,
      }))
      // Each example is found again in the text it is taken from, by the verifier's own function.
      .filter((claim) => isLongEnough(claim.quote) && containsQuote(matching.find(({ text }) => text.url === claim.sourceUrl)!.text.text, claim.quote))
      .slice(0, 2);
    const lowStar = source === "appstore" ? matching.filter((t) => (t.text.rating ?? 5) <= 2).length : null;
    // The poorest first, then the newest: the order a reader checks them in.
    const each = [...matching]
      .sort((a, b) => (a.text.rating ?? 6) - (b.text.rating ?? 6) || b.text.date.localeCompare(a.text.date))
      .map(({ text }) => ({ url: text.url, rating: source === "appstore" ? text.rating : null, date: text.date, quote: exampleQuote(text, source, competitor) }));
    return [{ topic, count: matching.length, lowStar, examples, each }];
  }).sort((a, b) => b.count - a.count);

  return { source, read: read.length, tagged: tagged.length, notAbout: read.length - tagged.length - untagged - notTagged, untagged, ...(notTagged > 0 ? { notTagged } : {}), ...(byCode > 0 ? { byCode } : {}), sentiments, topics };
}

/** Counts put into words by code, so that a lesson can cite them. Each shows one of the texts it counts. */
export function voiceClaims(competitor: string, counts: VoiceCounts): Omit<Claim, "id">[] {
  return counts.topics
    .filter((t) => t.topic !== "other" && t.count >= 2 && t.examples.length > 0)
    .slice(0, 3)
    .map((t) => {
      const text =
        counts.source === "appstore"
          ? `${t.count} of ${counts.tagged} tagged App Store reviews of ${competitor} mention ${t.topic}; ${t.lowStar} of those gave 1 or 2 stars.`
          : `${t.count} of ${counts.tagged} tagged Hacker News comments about ${competitor} mention ${t.topic}.`;
      const { sourceUrl, quote, capturedAt } = t.examples[0];
      return { text, competitor, sourceUrl, quote, capturedAt, kind: "fact" as const };
    });
}
