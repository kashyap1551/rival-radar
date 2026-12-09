---
name: click-path-audit
description: Trace every button and link a visitor can press, from the handler to what they see, to find clicks that do nothing visible, undo each other, or show their result out of view. Use after building or changing a page, before every push that touches the interface, and whenever a click "does nothing".
---

# Click-path audit

Adapted for this project from the `click-path-audit` skill in ECC (github.com/affaan-m/ECC, MIT licence, © 2026 Affaan Mustafa). This version adds the checks our own owner's tests found: a result shown out of view, and a jump down a long page.

## The question for every control

**After the click, does the visitor see, without scrolling, what the label promised?**

A control passes only if the handler does the right thing **and** the visitor can see that it did.

## Step 1: Map the state

For each store, context, reducer or URL parameter in the area, write one line per action:
`actionName → sets {…}; resets {…}`.

Mark every action that resets state it does not own. That reset is where most "does nothing" bugs come from.

## Step 2: Trace each control

For each button, link, row, tab, toggle and form submit on the page:

```text
TOUCHPOINT: "{label}" in {file}:{line}
  HANDLER: call 1 → sets {…}; call 2 → sets {…} / RESETS {…}
  PROMISE: what the label tells the visitor will happen
  SEEN:    what is inside the viewport after the click (1280×800 and 390×844)
  FOCUS:   where keyboard focus goes
  ADDRESS: does the URL change, and does Back undo it?
  VERDICT: PASS / BUG (pattern)
```

## The patterns

1. **Sequential undo.** A later call resets what an earlier call set.
2. **Async race.** The final state depends on which request finishes first.
3. **Stale closure.** The handler reads an old value.
4. **Missing transition.** The label says "Save", "Open" or "Send", but nothing is saved, opened or sent.
5. **Dead path.** A condition is never true, so the real work never runs.
6. **Effect interference.** An effect resets the state the click just set.
7. **Out of view.** The result appears, but below the fold or behind a closed panel, with no scroll and no focus move. The owner's "Open does nothing" bug was this.
8. **Long jump.** The click scrolls the visitor far down one long page, loses their place, and offers no way back. Prefer a view, a side panel or a dialog.
9. **Looks clickable, isn't.** It has a pointer cursor, an underline or a hover effect, but no handler. Make it work, or make it look like plain content.

## Step 3: Report

```text
CLICK-PATH-{n} [CRITICAL / HIGH / MEDIUM / LOW]
  Touchpoint: "{label}" in {file}:{line}
  Pattern: {one of the nine}
  Trace: 1. … 2. …
  Expected: …
  Actual: …
  Fix: …
```

- Fix every CRITICAL and HIGH finding in the same round, and give each fix a test.
- List the rest in the round report.

## Scope

- **After a new or changed page:** audit that page.
- **After a change to a shared store or layout:** audit every page that uses it.
- **Before a launch:** audit every page a visitor can reach.
