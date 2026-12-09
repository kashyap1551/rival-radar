import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// RR-33, the calm look: the seven values of the owner's decision, in light and in dark, and every pair of text and ground, of control border and ground, read at WCAG AA. Earlier rounds held the colours
// to the Product Family design (docs/design/product-family-tokens.css, RR-16) and to the black and amber of "Operator" (RR-19); the calm look replaces both, so those checks are gone with them.
// One value is not the round's: the light accent is #cc440e and not #d9480f. White on #d9480f reaches 4.30 to 1 and the primary button's label needs 4.5; #cc440e reaches 4.77 (the test below says so).
// Print uses the light values: the dark ones are for the screen only.

const site = readFileSync("src/app/globals.css", "utf8");

/** The names and values of the block that starts at `opening`. */
function block(css: string, opening: string): Record<string, string> {
  const at = css.indexOf(opening);
  if (at < 0) throw new Error(`no block starts with ${opening}`);
  const body = css.slice(at + opening.length, css.indexOf("}", at + opening.length));
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const light = block(site, ":root {\n  color-scheme: light;");
const darkScreen = block(site, '@media screen and (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {');
/** Dark where it is asked for: a visitor's own choice. */
const darkChosen = block(site, '@media screen {\n  [data-theme="dark"] {');
const shared = block(site, ":root,\n[data-theme] {");

/** The round's table, with the one light accent that differs (the note above). */
const SEVEN = {
  light: { bg: "#ffffff", surface: "#f6f7f9", border: "#e4e6eb", ink: "#14161a", "ink-2": "#5b616e", accent: "#cc440e", "accent-soft": "#fff1ea" },
  dark: { bg: "#0f1115", surface: "#171a20", border: "#262a33", ink: "#eceef2", "ink-2": "#9aa1ae", accent: "#ff7a33", "accent-soft": "#2a1a12" },
};

describe("the seven values of the calm look", () => {
  it.each(Object.entries(SEVEN.light))("light --%s", (name, value) => expect(light[name]).toBe(value));
  it.each(Object.entries(SEVEN.dark))("dark --%s, on a dark screen and where dark is chosen", (name, value) => {
    expect(darkScreen[name]).toBe(value);
    expect(darkChosen[name]).toBe(value);
  });
  it("says in the stylesheet that the light accent is not the round's, and why", () => {
    expect(site).toContain("the light --accent is #cc440e and not #d9480f");
    expect(contrast("#ffffff", "#d9480f")).toBeLessThan(4.5);
    expect(contrast("#ffffff", light.accent)).toBeGreaterThanOrEqual(4.5);
  });
  it("makes the names of the older pages from the seven", () => {
    expect(light).toMatchObject({ canvas: "var(--bg)", "surface-raised": "var(--surface)", "surface-sunken": "var(--bg)", "border-subtle": "var(--border)", "ink-secondary": "var(--ink-2)" });
    expect(shared).toMatchObject({ paper: "var(--bg)", muted: "var(--ink-2)", edge: "var(--border)", "accent-ink": "var(--on-accent)" });
  });
  it("keeps the dark values off paper, whether the system or the visitor asks for dark", () => {
    expect(site.match(/prefers-color-scheme: dark/g)).toHaveLength(1);
    expect(site).toContain("@media screen and (prefers-color-scheme: dark)");
    // The two blocks above are the only ones that set a dark value, and both are for a screen.
    expect(site.match(/--bg: #0f1115/g)).toHaveLength(2);
  });
  it("has no value of the black and amber of the older look", () => {
    expect(site).not.toMatch(/--op-|--accent-radar|--font-op|--font-inter|--font-jetbrains/);
    expect(site).not.toContain("JetBrains");
  });
  it("has a shadow in light only under a dialog, and a faint one in dark", () => {
    for (const name of ["shadow-xs", "shadow-sm", "shadow-md"]) {
      expect(light[name]).toBe("none");
      expect(darkScreen[name]).not.toBe("none");
      expect(darkChosen[name]).toBe(darkScreen[name]);
    }
  });
});

// ── Contrast (WCAG 2.1) ─────────────────────────────────────────────────────────────────────────────────────────────

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) =>
  rgb(hex)
    .map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

/** The grounds that text stands on: the page, a card, the side menu, a hovered row, a selected control and the marker's own ground. Where a value is made from another, its value is read through the name. */
const GROUNDS = ["bg", "surface", "surface-hover", "surface-selected", "accent-soft"];
/** Text and the grounds it stands on: 4.5 to 1, WCAG AA for text of any size (the large-text rule is not used). */
const TEXT: [string, string[]][] = [
  ["ink", GROUNDS],
  ["ink-2", GROUNDS],
  ["ink-tertiary", ["bg", "surface", "surface-hover"]],
  ["danger", ["bg", "surface"]],
  ["on-accent", ["accent"]],
  ["warning", ["warning-soft"]],
];
/** Control borders, focus rings and the orange shapes (the marker, the bar of the current place, the logo): 3 to 1. A control may stand on the page or on a card. */
const SHAPES: [string, string[]][] = [
  ["border-control", ["bg", "surface"]],
  ["ink", ["bg", "surface"]],
  ["accent", ["bg", "surface", "accent-soft"]],
];

describe.each([
  ["light, on screen and on paper", light],
  ["dark", darkScreen],
])("contrast, %s", (_, tokens) => {
  const of = (name: string) => tokens[name] ?? light[name];
  it.each(TEXT.flatMap(([text, grounds]) => grounds.map((ground) => [text, ground])))("--%s reads on --%s", (text, ground) => {
    expect(contrast(of(text), of(ground))).toBeGreaterThanOrEqual(4.5);
  });
  it.each(SHAPES.flatMap(([shape, grounds]) => grounds.map((ground) => [shape, ground])))("--%s shows on --%s", (shape, ground) => {
    expect(contrast(of(shape), of(ground))).toBeGreaterThanOrEqual(3);
  });
});
