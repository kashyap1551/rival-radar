import AxeBuilder from "@axe-core/playwright";
import { chromium, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { FIND, SNAPSHOT, whatChanged, type Found, type Snap } from "../e2e/sweepKit";
import { HOME, SAMPLES_VIEW } from "../src/app/wording";
import { VIEWS } from "../src/lib/report/views";
import { SAMPLES } from "../src/lib/samples/list";

// RR-29: a recruiter's walk through the LIVE site, read only. Not part of `npm run verify`; run it with `npm run live:check` (about ten minutes). It writes private/live-check/ (git-ignored):
// screenshots, and result.json with everything it saw. It opens pages and presses controls, with every request to /api/ refused by the browser, so nothing can start work, call an AI or a paid
// service, and no access code is ever typed. A control that tries to reach /api/ is listed, not pressed through. Link checks use plain GET requests: this site's own links all, another site's at most 6 each.

const LIVE = process.env.LIVE_URL ?? "https://rival-radar-olive.vercel.app";
const OUT = "private/live-check";
const SIZES = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } } as const;
type SizeName = keyof typeof SIZES;
const HIT = 40;
const POOL = 3;

mkdirSync(OUT, { recursive: true });

type PageAt = { name: string; url: string; menu?: boolean };
const pagesOf = (size: SizeName): PageAt[] => [
  { name: "home", url: "/" },
  { name: "plans", url: "/plans" },
  { name: "samples", url: "/samples" },
  { name: "start", url: "/start" },
  { name: "a page that is not there", url: "/not-a-page-of-this-site" },
  ...SAMPLES.flatMap((sample) => VIEWS.map((view) => ({ name: `${sample.id}, ${view}`, url: `/samples/${sample.id}?view=${view}` }))),
  ...(size === "phone" ? [{ name: "samples, menu open", url: "/samples", menu: true }, { name: `${SAMPLES[0].id}, menu open`, url: `/samples/${SAMPLES[0].id}`, menu: true }] : []),
];

const result: Record<string, unknown> = { liveUrl: LIVE, at: new Date().toISOString() };

async function newContext(browser: Browser, size: SizeName): Promise<{ context: BrowserContext; apiTried: string[]; page: Page }> {
  const phone = size === "phone";
  const context = await browser.newContext({ viewport: SIZES[size], ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const apiTried: string[] = [];
  // Nothing on this walk may start work on the server.
  await context.route("**/api/**", (route) => {
    apiTried.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
    return route.abort();
  });
  await context.addInitScript(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // A page that keeps nothing.
    }
  });
  return { context, apiTried, page: await context.newPage() };
}

async function ready(page: Page) {
  await page.waitForSelector("main, [data-report]");
  if (/\/samples\/[^/]+/.test(page.url())) await page.waitForSelector("[data-report]");
  await page.waitForFunction(() => !document.querySelector("[role=status]")?.textContent?.match(/^Loading/i));
}

const hydrated = (page: Page) =>
  page.waitForFunction(() => {
    const e = document.querySelector("[data-sweep-now]");
    return Boolean(e && Object.keys(e).some((k) => k.startsWith("__reactProps$") || k.startsWith("__reactFiber$")));
  });

/** What a page says about itself to a chat or a search result. Runs in the page. */
const META = `(() => {
  const m = (sel, attr) => { const e = document.querySelector(sel); return e ? e.getAttribute(attr) : null; };
  return {
    title: document.title,
    lang: document.documentElement.lang || null,
    description: m('meta[name=description]', 'content'),
    canonical: m('link[rel=canonical]', 'href'),
    ogTitle: m('meta[property="og:title"]', 'content'),
    ogDescription: m('meta[property="og:description"]', 'content'),
    ogImage: m('meta[property="og:image"]', 'content'),
    ogType: m('meta[property="og:type"]', 'content'),
    ogUrl: m('meta[property="og:url"]', 'content'),
    twitterCard: m('meta[name="twitter:card"]', 'content'),
    twitterImage: m('meta[name="twitter:image"]', 'content'),
    themeColor: m('meta[name="theme-color"]', 'content'),
    icon: m('link[rel~=icon]', 'href'),
    appleIcon: m('link[rel=apple-touch-icon]', 'href'),
    h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim().slice(0, 80)),
    scrollWidth: document.documentElement.scrollWidth,
    links: [...document.querySelectorAll('a[href]')].map((a) => a.href),
    images: [...document.images].map((i) => ({ src: i.currentSrc || i.src, alt: i.getAttribute('alt'), ok: i.complete && i.naturalWidth > 0 })),
  };
})()`;

type Meta = {
  title: string;
  lang: string | null;
  description: string | null;
  canonical: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  ogType: string | null;
  ogUrl: string | null;
  twitterCard: string | null;
  twitterImage: string | null;
  themeColor: string | null;
  icon: string | null;
  appleIcon: string | null;
  h1: string[];
  scrollWidth: number;
  links: string[];
  images: { src: string; alt: string | null; ok: boolean }[];
};

/** The first minute: a cold visitor, nothing kept, from the address to a sample report's headline and numbers. */
async function firstMinute(browser: Browser, size: SizeName, slow: boolean) {
  const { context, page } = await newContext(browser, size);
  const cdp = await context.newCDPSession(page);
  // "Slow" is about a phone on a middling mobile connection: 1.6 Mbit/s down, 150 ms to the server, and a processor four times slower.
  if (slow) {
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  await page.addInitScript(() => {
    (window as unknown as { __lcp: number }).__lcp = 0;
    new PerformanceObserver((list) => {
      const last = list.getEntries().at(-1);
      if (last) (window as unknown as { __lcp: number }).__lcp = last.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  const t0 = Date.now();
  await page.goto(LIVE + "/", { waitUntil: "load" });
  const loadMs = Date.now() - t0;
  await page.getByRole("heading", { level: 1, name: HOME.headline }).waitFor();
  const headlineMs = Date.now() - t0;
  await page.waitForFunction(() => document.querySelector(".hero-actions a") && Object.keys(document.querySelector(".hero-actions a")!).some((k) => k.startsWith("__reactProps$")));
  const interactiveMs = Date.now() - t0;
  const paint = await page.evaluate(() => ({
    fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
    lcp: Math.round((window as unknown as { __lcp: number }).__lcp),
    bytes: performance.getEntriesByType("resource").reduce((n, e) => n + ((e as PerformanceResourceTiming).transferSize || 0), 0) + (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).transferSize,
  }));
  const t1 = Date.now();
  await page.getByRole("link", { name: HOME.sample }).click();
  await page.getByRole("link", { name: SAMPLES_VIEW.read }).first().click();
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await page.locator("[data-stat]").first().waitFor();
  const jobMs = Date.now() - t1;
  const totalMs = Date.now() - t0;
  const where = new URL(page.url()).pathname;
  await page.screenshot({ path: `${OUT}/first-minute-${size}${slow ? "-slow" : ""}.png` });
  await context.close();
  return { size, slow, clicksToMainJob: 2, whereItEnds: where, loadMs, headlineMs, interactiveMs, fcpMs: paint.fcp, lcpMs: paint.lcp, kbTransferred: Math.round(paint.bytes / 1024), twoClicksMs: jobMs, totalMs };
}

type Finding = { page: string; size: string; what: string };

async function walk(browser: Browser, size: SizeName) {
  const findings: Finding[] = [];
  const add = (page: string, what: string) => findings.push({ page, size: `${SIZES[size].width} by ${SIZES[size].height}`, what });
  const { context, page: surveyor, apiTried } = await newContext(browser, size);
  const console_: { page: string; type: string; text: string }[] = [];
  const bad: { page: string; status: number | string; url: string }[] = [];
  let current = "";
  surveyor.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") console_.push({ page: current, type: m.type(), text: m.text().slice(0, 300) });
  });
  surveyor.on("pageerror", (e) => console_.push({ page: current, type: "pageerror", text: e.message.slice(0, 300) }));
  surveyor.on("requestfailed", (r) => {
    if (!new URL(r.url()).pathname.startsWith("/api/")) bad.push({ page: current, status: r.failure()?.errorText ?? "failed", url: r.url() });
  });
  surveyor.on("response", (r) => {
    if (r.status() >= 400 && !(current.includes("not there") && r.url().endsWith("/not-a-page-of-this-site"))) bad.push({ page: current, status: r.status(), url: r.url() });
  });
  const hosts = new Set<string>();
  surveyor.on("request", (r) => hosts.add(new URL(r.url()).host));

  const metas: Record<string, Meta> = {};
  const links = new Set<string>();
  const pool = await Promise.all(Array.from({ length: POOL }, () => newContext(browser, size)));
  const dead: string[] = [];
  const small: string[] = [];
  const skipped = new Map<string, number>();
  const once = new Set<string>();
  const pagesSeen: string[] = [];
  let clicked = 0;

  for (const at of pagesOf(size)) {
    current = at.name;
    const response = await surveyor.goto(LIVE + at.url, { waitUntil: "domcontentloaded" });
    if (at.name.includes("not there")) {
      if (response?.status() !== 404) add(at.name, `a missing address answered ${response?.status()}, not 404`);
    } else if (response?.status() !== 200) add(at.name, `answered ${response?.status()}`);
    await ready(surveyor);
    if (at.menu) await surveyor.getByRole("button", { name: /menu/i }).click();
    await surveyor.waitForLoadState("networkidle").catch(() => undefined);
    const slug = `${at.name}-${size}`.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    await surveyor.screenshot({ path: `${OUT}/${slug}.png` });
    const meta = (await surveyor.evaluate(META)) as Meta;
    metas[at.name] = meta;
    meta.links.forEach((l) => links.add(l));
    if (meta.scrollWidth > SIZES[size].width) add(at.name, `the page scrolls sideways (${meta.scrollWidth} px wide)`);
    if (meta.h1.length !== 1 && !at.name.includes("not there")) add(at.name, `has ${meta.h1.length} first-level headings`);
    for (const img of meta.images) {
      if (!img.ok) add(at.name, `a picture did not load: ${img.src}`);
      if (img.alt === null) add(at.name, `a picture has no alt attribute: ${img.src}`);
    }
    const scan = await new AxeBuilder({ page: surveyor }).analyze();
    for (const v of scan.violations.filter((v) => v.impact === "serious" || v.impact === "critical")) add(at.name, `accessibility, ${v.impact}: ${v.id}: ${v.help} (${v.nodes.length})`);

    // The keyboard: the first stops of Tab must each show where the focus is.
    await surveyor.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    for (let n = 0; n < 12; n++) {
      await surveyor.keyboard.press("Tab");
      const ring = await surveyor.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return null;
        const s = getComputedStyle(e);
        const visible = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow !== "none" && s.boxShadow !== "") || e.matches(":focus-visible") && s.borderColor !== "";
        return { label: (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 40), visible };
      });
      if (ring && !ring.visible) add(at.name, `keyboard focus on "${ring.label}" shows no outline or shadow`);
    }

    const found = (await surveyor.evaluate(FIND)) as Found[];
    const family = at.url.startsWith("/samples/") ? "report" : at.url;
    const todo: Found[] = [];
    for (const c of found) {
      if ((c.w < HIT || c.h < HIT) && !c.inline && !c.clipped) small.push(`${at.name}: ${c.label} (${c.cls}) is ${c.w} by ${c.h}`);
      const again = family === "report" && !c.skip && once.has(`${family}|${at.menu}|${c.key}`);
      if (c.skip || again) {
        const why = c.skip ?? "the same control as one already pressed on another view of this report";
        skipped.set(why, (skipped.get(why) ?? 0) + 1);
        continue;
      }
      if (family === "report") once.add(`${family}|${at.menu}|${c.key}`);
      todo.push(c);
    }
    pagesSeen.push(`${at.name}: ${found.length} controls, ${todo.length} pressed`);

    let next = 0;
    await Promise.all(
      pool.map(async ({ page }) => {
        for (let c = todo[next++]; c; c = todo[next++]) {
          clicked++;
          try {
            // Whatever the press before this one started is stopped first.
            await page.goto("about:blank");
            await page.goto(LIVE + at.url, { waitUntil: "domcontentloaded" });
            await ready(page);
            if (at.menu) await page.getByRole("button", { name: /menu/i }).click();
            const again = (await page.evaluate(FIND)) as Found[];
            if (again[c.i]?.key !== c.key) {
              dead.push(`${at.name}: ${c.label}: the page was not the same on a second load`);
              continue;
            }
            await page.evaluate((n) => document.querySelector(`[data-sweep="${n}"]`)!.setAttribute("data-sweep-now", ""), c.i);
            await hydrated(page);
            const control = page.locator(`[data-sweep="${c.i}"]`);
            await control.scrollIntoViewIfNeeded();
            const before = (await page.evaluate(`(() => (${SNAPSHOT})(document.querySelector('[data-sweep-now]')))()`)) as Snap;
            await control.click({ timeout: 5000 });
            // The live site answers over a real network: a change is waited for up to 3 seconds before a press counts as dead.
            let changed: string | null = null;
            for (let waited = 0; waited < 3000 && !changed; waited += 150) {
              await page.waitForTimeout(150);
              if (page.url() !== before.url) changed = "the address";
              else {
                // A page that is being replaced cannot be read: that is a press that went somewhere.
                changed = await page
                  .evaluate(`(() => { const c = document.querySelector('[data-sweep-now]') || document.body; return (${SNAPSHOT})(c); })()`)
                  .then((now) => whatChanged(before, now as Snap), () => "the page was replaced");
              }
            }
            if (!changed) dead.push(`${at.name}: ${c.label}${c.href ? ` -> ${c.href}` : ""}: nothing changed in view in 3 seconds`);
          } catch (error) {
            dead.push(`${at.name}: ${c.label}: the press failed: ${String((error as Error).message).split("\n")[0]}`);
          }
        }
      }),
    );
  }

  // What the stylesheets say (the polish check's mechanical rules), read from the live files.
  const sheets = await surveyor.evaluate(async () => {
    const hrefs = [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => (l as HTMLLinkElement).href);
    return Promise.all(hrefs.map(async (h) => ({ href: h, css: await (await fetch(h)).text() })));
  });
  const css = sheets.map((s) => s.css).join("\n");
  const polish = {
    transitionAll: (css.match(/transition(-property)?:\s*all|will-change:\s*all/g) ?? []).length,
    tabularNums: css.includes("tabular-nums"),
    textWrapBalance: css.includes("text-wrap:balance") || css.includes("text-wrap: balance"),
    reducedMotion: css.includes("prefers-reduced-motion"),
  };
  const apiOnLoad = [...new Set(apiTried)];
  await Promise.all([context, ...pool.map((p) => p.context)].map((c) => c.close()));
  return { size, findings, small, dead, console: console_, bad, hosts: [...hosts].sort(), metas, links: [...links].sort(), pagesSeen, clicked, skipped: [...skipped], polish, apiTried: apiOnLoad, apiTriedByPool: [...new Set(pool.flatMap((p) => p.apiTried))] };
}

/** Every link found, opened once with a plain GET. A site's own link must answer 200; another site's answer is listed as it is. */
async function checkLinks(urls: string[]) {
  const out: { url: string; status: number | string; kind: string }[] = [];
  const own = urls.filter((u) => u.startsWith(LIVE));
  const other = urls.filter((u) => !u.startsWith(LIVE) && /^https?:/.test(u));
  const byHost = new Map<string, string[]>();
  for (const u of other) byHost.set(new URL(u).host, [...(byHost.get(new URL(u).host) ?? []), u]);
  const get = async (url: string) => {
    try {
      const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "user-agent": "Mozilla/5.0 (rival-radar link check)" } });
      await res.body?.cancel();
      return res.status;
    } catch (error) {
      return (error as Error).name === "TimeoutError" ? "timeout" : String((error as Error).message);
    }
  };
  for (const url of own) out.push({ url, status: await get(url), kind: "this site" });
  // Other sites are not ours to load: at most 6 addresses of each, one at a time, 2 seconds apart (the first run asked a web archive for 156 pages at once and was answered 429, "too many requests").
  await Promise.all([...byHost.values()].map(async (list) => { for (const url of list.slice(0, 6)) { out.push({ url, status: await get(url), kind: "another site" }); await new Promise((r) => setTimeout(r, 2000)); } }));
  return out;
}

async function main() {
  const browser = await chromium.launch();
  result.firstMinute = [await firstMinute(browser, "desktop", false), await firstMinute(browser, "phone", false), await firstMinute(browser, "phone", true)];
  console.log(JSON.stringify(result.firstMinute, null, 1));
  const walks = [];
  for (const size of ["desktop", "phone"] as const) {
    const w = await walk(browser, size);
    walks.push(w);
    console.log(`walked ${size}: ${w.clicked} controls pressed, ${w.findings.length} findings, ${w.dead.length} dead, ${w.small.length} small, ${w.console.length} console lines`);
  }
  result.walks = walks;
  await browser.close();

  const all = [...new Set(walks.flatMap((w) => w.links))].map((l) => l.split("#")[0]);
  const unique = [...new Set(all)];
  result.links = process.env.SKIP_LINKS ? [] : await checkLinks(unique);
  console.log(`links: ${unique.length} unique, ${(result.links as { status: number | string }[]).filter((l) => l.status !== 200).length} not 200`);

  // The README's own links to the live site, and its pictures on GitHub (plain GET of the file page, not the API).
  const readme = readFileSync("README.md", "utf8");
  const targets = [...readme.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  const repo = "https://github.com/kashyap1551/rival-radar";
  const readmeUrls = [repo, ...targets.map((t) => (/^https?:/.test(t) ? t : t.startsWith("#") ? null : `${repo}/blob/main/${t}`)).filter((t): t is string => Boolean(t))];
  const raw = targets.filter((t) => !/^https?:|^#/.test(t) && /\.(png|jpe?g)$/.test(t)).map((t) => `https://raw.githubusercontent.com/kashyap1551/rival-radar/main/${t}`);
  result.readmeLinks = await checkLinks([...new Set([...readmeUrls, ...raw])]);
  console.log(`readme links: ${(result.readmeLinks as unknown[]).length}, not 200: ${(result.readmeLinks as { status: number | string }[]).filter((l) => l.status !== 200).length}`);

  writeFileSync(`${OUT}/result.json`, JSON.stringify(result, null, 1));
  console.log(`written ${OUT}/result.json`);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.log(`live check could not finish: ${error instanceof Error ? error.stack : String(error)}`);
    process.exit(1);
  },
);
