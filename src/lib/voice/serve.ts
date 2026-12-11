import { z } from "zod";
import { createBudget } from "../ai/budget";
import { createGroqClient } from "../ai/groq";
import { Ledger, tokensOf } from "../ai/ledger";
import { signingKey, signPage, textIsAsRead, TEXT_CHANGED } from "../facts/sign";
import { bodyOf, claudeFor, fail, guard, NOT_SET_UP, NOT_USABLE, ROUTE_AI_LIMITS, send, stopped, tooMany, type ServeDeps } from "../intake/serve";
import { isCountry, TOKEN_CAP, type SourceNote } from "../intake/types";
import { COUNTRIES, type VoiceSource } from "../report/types";
import { normalizeDomain } from "../sources/address";
import { realClock } from "../sources/http";
import { readTexts, toVoiceRead } from "./read";
import { tagBatch } from "./tag";


// The two routes of part D (RR-04). "Read reviews and comments": one request for one competitor, no AI. "Tag reviews and comments": one request
// for one batch of texts, one call to the AI. Both are part of the full report only. The texts the first route reads are signed, like the pages
// of RR-03, so that the second route can tell they are what was read for this report (src/lib/facts/sign.ts).

/** Reading may take a while: Apple allows about 20 searches a minute, and each country needs two, then its pages of reviews. */
export const REVIEWS_ROUTE_SECONDS = 120;
/** The tags route makes one call to the AI: a 60-second route, with the limits of the other short routes. */
export const TAGS_ROUTE_SECONDS = 60;
/** From the start of the request: no call to the AI is started after this, so that a second ask for the texts left out cannot outlive the route. */
export const TAGS_DEADLINE_MS = 52_000;
export const VOICE_NOT_IN_BRIEF = "Reviews and comments are part of the full report only.";

const MAX_TAG_BODY_BYTES = 120_000;

/** A text's source is told by its address, not by what the browser says. */
export const sourceOfUrl = (url: string): VoiceSource | null => (url.startsWith("https://apps.apple.com/") ? "appstore" : url.startsWith("https://news.ycombinator.com/") ? "hn" : null);

const reviewsBody = z.object({
  reportId: z.string().trim().min(1).max(100),
  product: z.string().trim().min(1).max(120),
  company: z.string().trim().max(120).default(""),
  domain: z.string().max(300),
  countries: z.array(z.string()).min(1).max(3),
  idea: z.string().max(2_000).default(""),
  audience: z.string().max(2_000).default(""),
});

export async function handleReviews(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  const turned = tooMany(request, deps.reviewsLimiter);
  if (turned) return turned;
  if (mode === "brief") return fail("invalid", VOICE_NOT_IN_BRIEF);
  const body = await bodyOf(request, reviewsBody);
  if (!body) return fail("invalid", NOT_USABLE);
  const domain = normalizeDomain(body.domain);
  if (!domain) return fail("invalid", "That is not a usable domain.");
  const countries = [...new Set(body.countries)].filter(isCountry);
  if (countries.length === 0 || countries.length !== new Set(body.countries).size) return fail("invalid", "Pick a country from the list.");
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);
  if (!deps.appStore?.findApp || !deps.appStore.readReviews || !deps.hn) return fail("not_set_up", NOT_SET_UP);

  const clock = deps.clock ?? realClock;
  const read = await readTexts(
    { product: body.product, company: body.company || body.product, domain, countries, now: new Date(clock.now()), idea: body.idea, audience: body.audience },
    { appStore: { findApp: deps.appStore.findApp, readReviews: deps.appStore.readReviews }, hn: deps.hn },
  );

  const key = signingKey(deps.groqKey);
  const voice = toVoiceRead({ competitor: body.product, domain }, read, (text) => signPage(key, { reportId: body.reportId, url: text.url, text: text.text, capturedAt: text.date }));
  const sources: SourceNote[] = [
    ...read.apps.map((app) => ({ url: app.reviewsUrl, what: `${app.name}: App Store reviews (${app.country})` })),
    ...(read.comments.length > 0 ? [{ url: "https://hn.algolia.com/api", what: `Hacker News comments about ${body.product}` }] : []),
  ];
  return send(200, { ok: true, mode, voice, sources, tokens: 0 });
}

const textBody = z.object({
  id: z.string().max(100),
  url: z.string().max(2_000),
  text: z.string().max(2_000),
  body: z.string().max(2_000),
  rating: z.number().int().min(1).max(5).nullable(),
  date: z.string().max(40),
  source: z.enum(["appstore", "hn"]),
  country: z.enum(COUNTRIES).nullable(),
  signature: z.string().max(200),
});

const tagsBody = z.object({
  reportId: z.string().trim().min(1).max(100),
  competitor: z.string().trim().min(1).max(120),
  source: z.enum(["appstore", "hn"]),
  texts: z.array(textBody).min(1).max(30),
  usedTokens: z.number().int().min(0).default(0),
});

export async function handleTags(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  const turned = tooMany(request, deps.tagsLimiter);
  if (turned) return turned;
  if (mode === "brief") return fail("invalid", VOICE_NOT_IN_BRIEF);
  const body = await bodyOf(request, tagsBody, MAX_TAG_BODY_BYTES);
  if (!body) return fail("invalid", NOT_USABLE);
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);
  const key = signingKey(deps.groqKey);
  // Every text is what the reading route saved for this report, and is of the source the request says.
  if (!body.texts.every((text) => text.source === body.source && sourceOfUrl(text.url) === body.source && textIsAsRead(key, body.reportId, text))) return fail("invalid", TEXT_CHANGED);

  const clock = deps.clock ?? realClock;
  const started = clock.now();
  const ledger = new Ledger();
  const used = () => body.usedTokens + tokensOf(ledger.total());
  const ai = createGroqClient({
    apiKey: deps.groqKey,
    ...claudeFor(mode, deps),
    fetcher: deps.fetcher,
    clock,
    ledger,
    budget: createBudget([{ label: "this report", limit: TOKEN_CAP[mode], used }]),
    onAnswer: deps.onAnswer,
    ...ROUTE_AI_LIMITS,
  });
  try {
    const result = await tagBatch(ai, { competitor: body.competitor, source: body.source, texts: body.texts, deadlineAt: started + TAGS_DEADLINE_MS });
    return send(200, { ok: true, mode, tags: result.tags, failed: result.failed, tokens: tokensOf(ledger.total()), usage: ledger.toJSON() });
  } catch (error) {
    return stopped(error, mode, tokensOf(ledger.total()));
  }
}
