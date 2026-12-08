import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// RR-16: the colours and sizes of the site are those of the Product Family design (docs/design/product-family-tokens.css), with Rival Radar's orange as the accent, and every text
// can be read on its ground in light and in dark. Print uses the light values: the dark ones are for the screen only.
// RR-18: one value differs from the design's file, the light control border, because a field or a switch may stand straight on the grey canvas. Light and dark follow the system,
// or the visitor's own choice (src/app/theme.ts).

const design = readFileSync("docs/design/product-family-tokens.css", "utf8");
const site = readFileSync("src/app/globals.css", "utf8");

/** The names and values of the block that starts at `opening`. */
function block(css: string, opening: string): Record<string, string> {
  const at = css.indexOf(opening);
  if (at < 0) throw new Error(`no block starts with ${opening}`);
  const body = css.slice(at + opening.length, css.indexOf("}", at + opening.length));
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const designLight = block(design, ':root, [data-theme="light"] {');
const designDark = block(design, '[data-theme="dark"] {');
const designSizes = block(design, ":root {\n  --space-1");
const light = block(site, ":root {\n  color-scheme: light;");
const darkScreen = block(site, '@media screen and (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {');
/** Dark where it is asked for: the home page, and a visitor's own choice. */
const darkChosen = block(site, '@media screen {\n  [data-theme="dark"] {');
const shared = block(site, ":root,\n[data-theme] {");

/** The other three products' accents, the family's default accent (Pipefinch's) and its focus ring: Rival Radar takes its own. */
const theirs = (name: string) => /pipefinch|career|pinquote/.test(name) || ["accent", "accent-soft", "on-accent", "focus-ring"].includes(name);
const family = (tokens: Record<string, string>) => Object.entries(tokens).filter(([name]) => !theirs(name));

describe("the tokens are the design's", () => {
  it.each(family(designLight).filter(([name]) => name !== "border-control"))("light --%s", (name, value) => expect(light[name]).toBe(value));
  it("takes Pipefinch's darker control border in light, in place of the file's (3.11 to 1 on the canvas; the file's reaches 2.88)", () => {
    expect(designLight["border-control"]).toBe("#8a919e");
    expect(light["border-control"]).toBe("#848b98");
    expect(contrast(light["border-control"], light.canvas)).toBeCloseTo(3.11, 2);
    expect(contrast(designLight["border-control"], light.canvas)).toBeCloseTo(2.88, 2);
  });
  it.each(family(designDark))("dark --%s, on a dark screen and where dark is chosen", (name, value) => {
    expect(darkScreen[name]).toBe(value);
    expect(darkChosen[name]).toBe(value);
  });
  it.each(Object.entries(designSizes).filter(([name]) => name !== "font-sans"))("--%s", (name, value) => expect(light[name]).toBe(value));

  it("takes Rival Radar's orange as the accent and the focus ring", () => {
    expect(shared).toMatchObject({ accent: "var(--accent-radar)", "accent-soft": "var(--accent-radar-soft)", "on-accent": "var(--on-accent-radar)", "accent-ink": "var(--on-accent-radar)", "focus-ring": "var(--accent-radar)" });
    expect([light["accent-radar"], light["on-accent-radar"]]).toEqual(["#c2410c", "#ffffff"]);
    expect([darkScreen["accent-radar"], darkScreen["on-accent-radar"]]).toEqual(["#fb923c", "#1f0d02"]);
    expect(readFileSync("src/app/icon.svg", "utf8")).toContain('fill="#c2410c"');
  });

  it("keeps the dark values off paper, whether the system or the visitor asks for dark", () => {
    expect(site.match(/prefers-color-scheme: dark/g)).toHaveLength(1);
    expect(site).toContain("@media screen and (prefers-color-scheme: dark)");
    // The two blocks above are the only ones that set a dark value, and both are for a screen.
    expect(site.match(/--canvas: #0a0b0d/g)).toHaveLength(2);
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
/** A colour laid over another at a share of itself. */
const over = (top: string, share: number, under: string) => `#${rgb(top).map((c, i) => Math.round(c * share + rgb(under)[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;

const GROUNDS = ["canvas", "surface", "surface-raised", "surface-sunken"];
/** Text and the grounds it stands on: 4.5 to 1. */
const TEXT: [string, string[]][] = [
  ["ink", [...GROUNDS, "surface-hover", "accent-radar-soft"]],
  ["ink-secondary", [...GROUNDS, "surface-hover", "accent-radar-soft"]],
  ["ink-tertiary", GROUNDS],
  ["accent-radar", [...GROUNDS, "accent-radar-soft"]],
  ["danger", GROUNDS],
  ["on-accent-radar", ["accent-radar"]],
  ["warning", ["warning-soft"]],
];
/** Control borders, focus rings and icons: 3 to 1. A control may stand on the canvas or on a card. */
const SHAPES: [string, string[]][] = [
  ["border-control", GROUNDS],
  ["accent-radar", GROUNDS],
];

describe.each([
  ["light, on screen and on paper", light],
  ["dark", darkScreen],
])("contrast, %s", (_, tokens) => {
  it.each(TEXT.flatMap(([text, grounds]) => grounds.map((ground) => [text, ground])))("--%s reads on --%s", (text, ground) => {
    expect(contrast(tokens[text], tokens[ground])).toBeGreaterThanOrEqual(4.5);
  });
  it.each(SHAPES.flatMap(([shape, grounds]) => grounds.map((ground) => [shape, ground])))("--%s shows on --%s", (shape, ground) => {
    expect(contrast(tokens[shape], tokens[ground])).toBeGreaterThanOrEqual(3);
  });
});

describe("contrast on the home page", () => {
  // The warm near-black, and the same under the faint glow at the top, where the header stands.
  const grounds = ["#0b0806", over("#fb923c", 0.12, "#0b0806")];
  it.each(["ink", "ink-secondary", "accent-radar"])("--%s reads on the warm dark", (name) => {
    for (const ground of grounds) expect(contrast(darkChosen[name], ground)).toBeGreaterThanOrEqual(4.5);
  });
});
