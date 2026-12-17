// The two pieces of browser code and the comparison that the dead-click sweep is made of (RR-25, part C), shared with scripts/liveCheck.ts (RR-29) so that the live site is swept with the very same rules.

export type Found = { i: number; key: string; cls: string; label: string; href: string | null; w: number; h: number; inline: boolean; clipped: boolean; skip: string | null };

/** Every visible, enabled control of the page, in page order, each with the reason it is not clicked, if it is not. Runs in the page. */
export const FIND = `(() => {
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
    else if (tag === 'a' && /^mailto:/.test(href)) skip = 'a link that opens the visitor\\'s mail (RR-63): it leaves the page and shows nothing in it';
    else if (e.type === 'file') skip = 'opens the computer\\'s file picker';
    else if (e.type === 'text' || e.type === 'password' || tag === 'textarea') skip = 'a field: it takes typing, not a click';
    else if (href && href.startsWith('#claim-')) {
      const list = e.closest('[data-claim-list]') || document.body;
      if (seen.has(list)) skip = 'a claim link: the first of its list is clicked here, every one is opened in rr24.e2e.ts';
      seen.add(list);
    } else if (href && href.startsWith('#map-pages-')) {
      if (seen.has('p:' + href)) skip = 'a market map link to a list of pages already clicked on this page';
      seen.add('p:' + href);
    } else if (seen.has('k:' + key)) skip = 'the same control (name and target) as one already clicked on this page';
    seen.add('k:' + key);
    out.push({ i: out.length, key, cls: (typeof e.className === 'string' ? e.className : '').split(/\\s+/).filter(Boolean).slice(0, 2).join('.') || tag, label, href, w: Math.round(box.width), h: Math.round(box.height), inline: Boolean(sentence), clipped: tag === 'a' && (e.classList.contains('b-link') || e.classList.contains('b-claim')) && e.parentElement.tagName === 'SPAN', skip });
    e.setAttribute('data-sweep', String(out.length - 1));
  }
  return out;
})()`;

/** What the visitor can see and where they are: compared before and after a click. Runs in the page. */
export const SNAPSHOT = `((control) => {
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

export type Snap = { url: string; dialogs: number; focus: string | null; text: string; state: string };

export function whatChanged(before: Snap, after: Snap): string | null {
  if (after.url !== before.url) return "the address";
  if (after.dialogs > before.dialogs) return "a dialog opened";
  if (after.focus && after.focus !== before.focus) return "the focus moved to a heading or region";
  if (after.state !== before.state) return "the control's own state";
  if (after.text !== before.text) return "the text in view";
  return null;
}
