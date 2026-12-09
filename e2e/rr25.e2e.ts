import { expect, test, type Browser, type Page } from "@playwright/test";
import { VIEWS } from "../src/lib/report/views";
import { SAMPLES } from "../src/lib/samples/list";
import { HOME, SAMPLES_VIEW, START } from "../src/app/wording";

// RR-25, part C: the dead-click sweep. It opens each page a visitor can reach, finds every visible, enabled control, and clicks each one from a fresh page. A click passes if the
// visitor can see that something happened: the address changed, a dialog or side panel opened, the focus moved to a new heading or region, or the text inside the viewport changed (a
// change below the fold does not count). One more change counts: the control's own state (pressed, checked, expanded, current, open) or the theme of the page, which is how a switch
// answers. Nothing is sent to a step route and nothing calls an AI: the sweep has no key, and the start page is never given an idea.
//
// Pages of a report are clicked four at a time (separate browser contexts of the same size) so that a click from a fresh page for every control still takes minutes, not an hour.

const POOL = 4;
const SIZES = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } } as const;
/** The least width and height of a control the visitor presses, in pixels (RR-25, part C6). */
const HIT = 40;

type Found = { i: number; key: string; cls: string; label: string; href: string | null; w: number; h: number; inline: boolean; clipped: boolean; skip: string | null };

/** Every visible, enabled control of the page, in page order, each with the reason it is not clicked, if it is not. Runs in the page. */
const FIND = `(() => {
  const seen = new Set();
  const all = [...document.querySelectorAll('a[href], button, summary, [role=tab], [role=button], input[type=checkbox], input[type=radio], input[type=file], input[type=text], input[type=password], textarea')];
  const shown = (e) => {
    if (e.closest('[hidden], [inert]')) return false;
    for (let n = e; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      // What stands in a closed disclosure box is not shown, except its summary.
      if (n.tagName === 'DETAILS' && !n.open && !(e.tagName === 'SUMMARY' && e.parentElement === n)) return false;
    }
    return e.getClientRects().length > 0;
  };
  const name = (e) => (e.getAttribute('aria-label') || e.innerText || e.value || e.getAttribute('title') || e.getAttribute('id') || '').replace(/\\s+/g, ' ').trim().slice(0, 70);
  const out = [];
  document.querySelectorAll('[data-sweep]').forEach((e) => e.removeAttribute('data-sweep'));
  for (const e of all) {
    if (!shown(e) || e.disabled || e.getAttribute('aria-disabled') === 'true') continue;
    const tag = e.tagName.toLowerCase();
    const href = tag === 'a' ? e.getAttribute('href') : null;
    const box = ((e.type === 'checkbox' || e.type === 'radio') && e.closest('label') ? e.closest('label') : e).getBoundingClientRect(); // a box in a label is pressed by the label
    const sentence = tag === 'a' && e.parentElement && e.parentElement.closest('p, li, dd, dt, h1, h2, h3, h4, span, td') && (e.parentElement.textContent || '').trim() !== (e.textContent || '').trim() && getComputedStyle(e).display === 'inline';
    const label = tag + ' "' + name(e) + '"';
    const key = tag + '|' + (e.getAttribute('role') || e.type || '') + '|' + name(e) + '|' + (href || '');
    let skip = null;
    if (e.dataset.qaSkip) skip = e.dataset.qaSkip;
    else if (e.getAttribute('aria-pressed') === 'true') skip = 'the choice that is already made in its group';
    else if (e.getAttribute('aria-current') === 'page' && href && href.startsWith('/') && new URL(href, location.href).pathname === location.pathname) skip = 'the link to the page the visitor is on';
    else if (tag === 'a' && (e.target === '_blank' || /^https?:/.test(href) && new URL(href, location.href).origin !== location.origin)) skip = 'a link to another site';
    else if (e.type === 'file') skip = 'opens the computer\\'s file picker';
    else if (e.type === 'text' || e.type === 'password' || tag === 'textarea') skip = 'a field: it takes typing, not a click';
    else if (href && href.startsWith('#claim-')) {
      const list = e.closest('[data-claim-list]') || document.body;
      if (seen.has(list)) skip = 'a claim link: the first of its list is clicked here, every one is opened in rr24.e2e.ts';
      seen.add(list);
    } else if (seen.has('k:' + key)) skip = 'the same control (name and target) as one already clicked on this page';
    seen.add('k:' + key);
    out.push({ i: out.length, key, cls: (typeof e.className === 'string' ? e.className : '').split(/\\s+/).filter(Boolean).slice(0, 2).join('.') || tag, label, href, w: Math.round(box.width), h: Math.round(box.height), inline: Boolean(sentence), clipped: tag === 'a' && e.classList.contains('b-link') && e.parentElement.tagName === 'SPAN', skip });
    e.setAttribute('data-sweep', String(out.length - 1));
  }
  return out;
})()`;

/** What the visitor can see and where they are: compared before and after a click. Runs in the page. */
const SNAPSHOT = `((control) => {
  const text = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (!p || p.closest('script, style, [inert], .sr-only') || !(n.textContent || '').trim()) continue;
    const s = getComputedStyle(p);
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const inside = [...r.getClientRects()].some((b) => b.width > 0 && b.height > 0 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth);
    if (inside) text.push(n.textContent.trim());
  }
  const a = document.activeElement;
  const heading = a && (/^H[1-6]$/.test(a.tagName) || a.getAttribute('tabindex') === '-1' || ['region', 'dialog', 'alert', 'status'].includes(a.getAttribute('role') || ''));
  return {
    url: location.href,
    dialogs: [...document.querySelectorAll('[role=dialog]')].filter((d) => d.getClientRects().length > 0).length,
    focus: a && a !== control && !control.contains(a) && heading ? a.tagName + '#' + a.id + ':' + (a.textContent || '').slice(0, 40) : null,
    text: text.join('|'),
    state: [control.getAttribute('aria-pressed'), control.getAttribute('aria-expanded'), control.getAttribute('aria-current'), control.checked, control.closest('details') && control.closest('details').open, document.documentElement.getAttribute('data-theme')].join(','),
  };
})`;

type Snap = { url: string; dialogs: number; focus: string | null; text: string; state: string };

function whatChanged(before: Snap, after: Snap): string | null {
  if (after.url !== before.url) return "the address";
  if (after.dialogs > before.dialogs) return "a dialog opened";
  if (after.focus && after.focus !== before.focus) return "the focus moved to a heading or region";
  if (after.state !== before.state) return "the control's own state";
  if (after.text !== before.text) return "the text in view";
  return null;
}

async function ready(page: Page) {
  await page.waitForSelector("main, [data-report]");
  // A report is read after the page is shown.
  if (/\/samples\/[^/]+/.test(page.url())) await page.waitForSelector("[data-report]");
  await page.waitForFunction(() => !document.querySelector("[role=status]")?.textContent?.match(/^Loading/i));
}

/** Waits until React has taken the control over: a click before that is no click. */
const hydrated = (page: Page) =>
  page.waitForFunction(() => {
    const e = document.querySelector("[data-sweep-now]");
    return Boolean(e && Object.keys(e).some((k) => k.startsWith("__reactProps$") || k.startsWith("__reactFiber$")));
  });

type Page_ = { name: string; url: string; menu?: boolean };

/** Clicks the control `i` of a fresh page; returns what changed, or null for nothing. Null with `nothing` = a click that showed nothing. */
async function clickFresh(page: Page, at: Page_, i: number, expectKey: string): Promise<{ changed: string | null; note?: string }> {
  await page.goto(at.url, { waitUntil: "domcontentloaded" });
  await ready(page);
  if (at.menu) await page.getByRole("button", { name: /menu/i }).click();
  const found = (await page.evaluate(FIND)) as Found[];
  if (found[i]?.key !== expectKey) return { changed: null, note: "the page was not the same on a second load" };
  const control = page.locator(`[data-sweep="${i}"]`);
  await page.evaluate((n) => document.querySelector(`[data-sweep="${n}"]`)!.setAttribute("data-sweep-now", ""), i);
  await hydrated(page);
  await control.scrollIntoViewIfNeeded();
  const before = (await page.evaluate(`(() => (${SNAPSHOT})(document.querySelector('[data-sweep-now]')))()`)) as Snap;
  await control.click({ timeout: 5000 });
  // The longest answer a page gives is its fade of 160 ms.
  await page.waitForTimeout(300);
  // A click that goes to another page needs no more looking.
  if (page.url() !== before.url) return { changed: "the address" };
  const after = (await page.evaluate(`(() => { const c = document.querySelector('[data-sweep-now]') || document.body; return (${SNAPSHOT})(c); })()`)) as Snap;
  return { changed: whatChanged(before, after) };
}

async function newPage(browser: Browser, size: (typeof SIZES)[keyof typeof SIZES]) {
  const phone = size.width < 1024;
  const context = await browser.newContext({ viewport: size, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  // The sweep has no key and nothing to spend: a step route that is called at all is refused.
  await context.route("**/api/**", (route) => route.abort());
  // Each page starts as a visitor's first: nothing kept from the click before (the theme is kept in the browser).
  await context.addInitScript(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // A page that keeps nothing.
    }
  });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  return context.newPage();
}

const pagesOf = (size: keyof typeof SIZES): Page_[] => [
  { name: "home", url: "/" },
  { name: "plans", url: "/plans" },
  { name: "samples", url: "/samples" },
  { name: "start", url: "/start" },
  { name: "a page that is not there", url: "/not-a-page-of-this-site" },
  ...SAMPLES.flatMap((sample) => VIEWS.map((view) => ({ name: `${sample.id}, ${view}`, url: `/samples/${sample.id}?view=${view}` }))),
  // On a phone the sidebar is behind the menu button: its controls are swept with the menu open.
  ...(size === "phone" ? [{ name: "samples, menu open", url: "/samples", menu: true }, { name: `${SAMPLES[0].id}, menu open`, url: `/samples/${SAMPLES[0].id}`, menu: true }] : []),
];

for (const size of ["desktop", "phone"] as const) {
  test(`${size}: every control a visitor can reach shows something when it is clicked, and is at least ${HIT} by ${HIT} px`, async ({ browser }, info) => {
    test.skip(info.project.name !== size, "each size is swept on its own project");
    test.setTimeout(1_500_000);
    const dead: string[] = [];
    const small: string[] = [];
    const skipped = new Map<string, number>();
    const checked: string[] = [];
    let clicked = 0;
    const surveyor = await newPage(browser, SIZES[size]);
    const pool = await Promise.all(Array.from({ length: POOL }, () => newPage(browser, SIZES[size])));
    // A control that stands on every view of a report is clicked on the first view only.
    const once = new Set<string>();

    for (const at of pagesOf(size)) {
      await surveyor.goto(at.url, { waitUntil: "domcontentloaded" });
      await ready(surveyor);
      if (at.menu) await surveyor.getByRole("button", { name: /menu/i }).click();
      const found = ((await surveyor.evaluate(FIND)) as Found[]).filter((c) => !c.href?.startsWith("#claim-") || true);
      const family = at.url.startsWith("/samples/") ? "report" : at.url;
      const todo: Found[] = [];
      for (const c of found) {
        if (c.w < HIT || c.h < HIT) {
          if (c.inline) skipped.set("too small to press, but inside a sentence", (skipped.get("too small to press, but inside a sentence") ?? 0) + 1);
          else if (c.clipped) skipped.set("too small to press: the link is the text of a battlecard line that is cut to a fixed number of lines, so a taller box would break the cut", (skipped.get("too small to press: the link is the text of a battlecard line that is cut to a fixed number of lines, so a taller box would break the cut") ?? 0) + 1);
          else small.push(`${at.name}: ${c.label} (${c.cls}) is ${c.w} by ${c.h}`);
        }
        const again = family === "report" && !c.skip && once.has(`${family}|${at.menu}|${c.key}`);
        if (c.skip || again) {
          const why = c.skip ?? "the same control (name and target) as one already clicked on another view of this report";
          skipped.set(why, (skipped.get(why) ?? 0) + 1);
          continue;
        }
        if (family === "report") once.add(`${family}|${at.menu}|${c.key}`);
        todo.push(c);
      }
      checked.push(`${at.name}: ${found.length} controls, ${todo.length} clicked`);
      // Four pages at a time.
      let next = 0;
      await Promise.all(
        pool.map(async (page) => {
          for (let c = todo[next++]; c; c = todo[next++]) {
            clicked++;
            try {
              const result = await clickFresh(page, at, c.i, c.key);
              if (!result.changed) dead.push(`${at.name} at ${SIZES[size].width} by ${SIZES[size].height}: ${c.label}${c.href ? ` -> ${c.href}` : ""}: ${result.note ?? "nothing changed in view"}`);
            } catch (error) {
              dead.push(`${at.name}: ${c.label}: the click failed: ${String((error as Error).message).split("\n")[0]}`);
            }
          }
        }),
      );
    }
    console.log(`sweep ${size}: ${clicked} clicked\n${checked.join("\n")}\nskipped:\n${[...skipped].map(([why, n]) => `  ${n} x ${why}`).join("\n")}`);
    await Promise.all([surveyor, ...pool].map((p) => p.context().close()));
    expect(dead, "clicks that showed nothing").toEqual([]);
    expect(small, `controls under ${HIT} by ${HIT} px`).toEqual([]);
  });
}

// RR-25, part G: from the home page to the first meaningful result, a sample report's headline with its numbers. Measured against this computer's own build, so the seconds are the page's
// own, with no network between it and the visitor: the number for the case study's "Measured" line is the clicks, and the seconds are an upper limit of what the page itself costs.
test("time to first value: the clicks and seconds from the home page to a report's headline", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  await page.waitForFunction(() => document.querySelector(".hero-actions a") && Object.keys(document.querySelector(".hero-actions a")!).some((k) => k.startsWith("__reactProps$")));
  const started = Date.now();
  await page.getByRole("link", { name: HOME.sample }).click();
  await page.getByRole("link", { name: SAMPLES_VIEW.read }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("[data-stat]").first()).toBeVisible();
  const seconds = (Date.now() - started) / 1000;
  console.log(`time to first value, ${info.project.name}: 2 clicks, ${seconds.toFixed(1)} s (home page to a sample report's headline and numbers, built locally)`);
  expect(seconds, "seconds from the click on the home page").toBeLessThan(10);
});

// RR-25, part D (CLICK-PATH-1 and SILENT-2): a browser that refuses to keep the new report must not leave the button on "Starting" with nothing happening.
test("the start page says so when the report cannot be saved, and the button is pressable again", async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("The disk is full.", "QuotaExceededError");
    };
  });
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/")) sent.push(request.url());
  });
  await page.goto("/start", { waitUntil: "networkidle" });
  await page.getByLabel(START.ideaLabel).fill("A UPI app for flatmates to split rent, bills and groceries.");
  await page.getByLabel("India").check();
  await page.getByRole("button", { name: START.submit }).click();
  await expect(page.getByRole("alert").filter({ hasText: START.saveFailed })).toBeVisible();
  await expect(page.getByRole("button", { name: START.submit })).toBeEnabled();
  expect(new URL(page.url()).pathname).toBe("/start");
  expect(sent, "nothing is sent to a step when nothing was saved").toEqual([]);
});
