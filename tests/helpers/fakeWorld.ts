import { fixture, htmlResponse, jsonResponse, textResponse } from "./fakeNet";

// A small invented market on a network that exists only inside a test: eight proposed products on example.com, their pages, old
// copies of them in an archive, an app store, a forum search, and an AI that answers each kind of request as asked.

export const PRODUCTS = ["Notewell", "Callbird", "Dealscribe", "Pitchpad", "Recapper", "Summly", "Talkledger", "Briefbee"];
export const domainOf = (name: string) => `${name.toLowerCase()}.example.com`;

/** Talkledger does not answer. Summly turns readers away, but the archive has it. */
const GONE = domainOf("Talkledger");

const named = (html: string, name: string) => html.replaceAll("Notewell", name).replaceAll("notewell", name.toLowerCase());
// Pitchpad serves its home page in German, to test the "page served in" note.
const homeOf = (name: string) => named(fixture("website/home.html"), name).replace('<html lang="en">', name === "Pitchpad" ? '<html lang="de-DE">' : '<html lang="en">');
const pricingOf = (name: string) => named(fixture("website/pricing.html"), name);
const oldPricingOf = (name: string) => named(fixture("wayback/pricing-old.html"), name);

const productOfHost = (host: string) => PRODUCTS.find((p) => domainOf(p) === host.replace(/^www\./, ""));

function website(url: URL): Response | undefined {
  const name = productOfHost(url.hostname);
  if (!name || url.hostname.endsWith(GONE)) return undefined;
  if (url.pathname === "/robots.txt") return textResponse("User-agent: *\nDisallow: /admin\n");
  if (url.pathname === "/") return htmlResponse(homeOf(name));
  if (url.pathname === "/pricing") return htmlResponse(pricingOf(name));
  return undefined;
}

function archive(url: URL): Response | undefined {
  if (url.pathname === "/cdx/search/cdx") {
    const page = url.searchParams.get("url")!;
    return jsonResponse(fixture("wayback/cdx.json").replaceAll("https://notewell.example.com/pricing", page));
  }
  const copy = /^\/web\/(\d{14})id_\/(.+)$/.exec(url.pathname);
  if (!copy) return undefined;
  const name = productOfHost(new URL(copy[2]).hostname)!;
  if (new URL(copy[2]).pathname === "/") return htmlResponse(homeOf(name));
  // Callbird's price never changed; the others charged less until 2026.
  return htmlResponse(name === "Callbird" || copy[1] > "20260101" ? pricingOf(name) : oldPricingOf(name));
}

const appId = (name: string) => 910000000 + PRODUCTS.indexOf(name);
const HAS_APP = ["Notewell", "Callbird", "Dealscribe"];

function appStore(url: URL): Response | undefined {
  const record = (name: string) => ({ trackId: appId(name), trackName: `${name}: Notes`, sellerName: `${name} Inc.`, sellerUrl: `https://${domainOf(name)}`, bundleId: "x", userRatingCount: 10 });
  if (url.pathname === "/search") {
    const name = url.searchParams.get("term")!;
    return jsonResponse({ results: HAS_APP.includes(name) ? [record(name)] : [] });
  }
  if (url.pathname === "/lookup") return jsonResponse({ results: [record(PRODUCTS[Number(url.searchParams.get("id")) - 910000000])] });
  const id = Number(/id=(\d+)/.exec(url.pathname)?.[1]);
  if (!id) return undefined;
  const entry = Array.from({ length: 30 }, (_, i) => ({
    id: { label: `${id}${i}` },
    "im:rating": { label: i % 2 === 0 ? "1" : "5" },
    "im:version": { label: "2.0" },
    title: { label: i % 2 === 0 ? "Too costly" : "Great tool" },
    content: { label: i % 2 === 0 ? `The price rose and is too high for a small team, note ${i}. Write to me@mail.example.org` : `Very easy to use every single day, note ${i}.` },
    updated: { label: `2026-11-${String(28 - (i % 27)).padStart(2, "0")}T00:00:00-07:00` },
  }));
  return jsonResponse({ feed: { entry } });
}

function forum(url: URL): Response {
  const query = url.searchParams.get("query")!;
  const name = PRODUCTS.find((p) => query === p || query === domainOf(p));
  if (!name) return jsonResponse({ hits: [] });
  return jsonResponse({
    hits: [1, 2, 3].map((n) => ({ objectID: `${appId(name)}${n}`, created_at: `2026-0${n}-01T00:00:00Z`, comment_text: `${name} is fine but the price is steep, comment ${n}.` })),
  });
}

type ChatBody = { model: string; messages: { role: string; content: string }[] };

function answerFor({ model, messages }: ChatBody): unknown {
  const [system, user] = messages.map((m) => m.content);
  if (system.startsWith("You are a market researcher")) {
    return { competitors: PRODUCTS.map((name) => ({ name, domain: `www.${domainOf(name)}`, reason: `${name} writes call notes.` })) };
  }
  if (system.startsWith("You pull facts")) {
    return {
      facts: [
        { field: "promise", text: "It promises notes that write themselves.", quote: "Sales notes that write themselves", page: "home" },
        { field: "audience", text: "It is for small sales teams.", quote: "Built for small sales teams", page: "pricing" },
        { field: "plan", text: "The Team plan costs $19 per user a month.", quote: "$19 per user a month", page: "pricing", plan: "Team", price: "$19 per user a month" },
        { field: "trial", text: "There is a 14-day free trial.", quote: "Start a 14-day free trial", page: "pricing", value: "yes" },
        { field: "free_tier", text: "An invented fact that no page holds.", quote: "Free forever for everyone", page: "pricing", value: "yes" },
      ],
    };
  }
  if (system.startsWith("You compare")) {
    return user.includes("$15")
      ? { changes: [{ field: "price", text: "The Team plan went from $15 to $19 per user a month.", before_quote: "$15 per user a month", after_quote: "$19 per user a month" }] }
      : { changes: [] };
  }
  if (system.startsWith("You tag")) {
    const lines = user.split("\n").filter((l) => /^\d+\. /.test(l));
    return { items: lines.map((l, i) => ({ n: i + 1, topics: /price|costly/i.test(l) ? ["price"] : ["ease of use"], sentiment: /price|costly/i.test(l) ? "negative" : "positive", about: true })) };
  }
  if (system.startsWith("You advise")) {
    const ids = [...user.matchAll(/^((?:us|in)-c\d{3}) /gm)].map((m) => m[1]);
    const writer = model.startsWith("qwen") ? "first" : "second";
    const kinds = ["gap", "copy", "avoid", "pitch", "price"];
    const good = (n: number) => ({ kind: kinds[n % 5], text: `Undercut Notewell by $${n + 1} a user (${ids[0]}) as the ${writer} idea ${n}.`, claim_ids: [ids[n % ids.length], ids[(n + 1) % ids.length]] });
    if (user.includes("These were refused") || user.includes("new lessons")) {
      const wanted = Number(/Write exactly (\d+) new lessons/.exec(user)![1]);
      return { lessons: Array.from({ length: wanted }, (_, i) => good(20 + i)) };
    }
    // Eight good ones, one generic and one that cites a claim that does not exist.
    return {
      lessons: [
        ...Array.from({ length: 8 }, (_, i) => good(i)),
        { kind: "gap", text: "Build a strong brand.", claim_ids: ids.slice(0, 2) },
        { kind: "gap", text: "Sell to Callbird's leavers.", claim_ids: [ids[0], "us-c999"] },
      ],
    };
  }
  throw new Error(`unexpected request: ${system.slice(0, 40)}`);
}

export type World = {
  /** Return a Response to stand in for the usual answer. */
  override?: (url: URL, body: ChatBody | null) => Response | undefined;
  /** The size every AI request is said to have had. */
  promptTokens?: number;
};

export function worldAnswer(world: World = {}) {
  return (address: string, init?: RequestInit): Response | undefined => {
    const url = new URL(address);
    const body = url.hostname === "api.groq.com" ? (JSON.parse(String(init!.body)) as ChatBody) : null;
    const instead = world.override?.(url, body);
    if (instead) return instead;
    if (body) return jsonResponse({ choices: [{ message: { content: JSON.stringify(answerFor(body)) }, finish_reason: "stop" }], usage: { prompt_tokens: world.promptTokens ?? 900, completion_tokens: 200 } });
    if (url.hostname === "web.archive.org") return archive(url);
    if (url.hostname === "itunes.apple.com") return appStore(url);
    if (url.hostname === "hn.algolia.com") return forum(url);
    if (url.hostname === domainOf("Summly")) {
      if (url.pathname === "/robots.txt") return textResponse("User-agent: *\n");
      return htmlResponse("no robots please", 403);
    }
    return website(url);
  };
}
