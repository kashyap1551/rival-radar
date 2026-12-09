import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

// RR-33, the calm look. Three rules of the owner's decision, held where code can hold them:
//   1. No heading, button, menu item or label is set in capitals by the styles or in the mono font. The mono is for web addresses and the names of sources under a claim only.
//   2. The orange (--accent and --accent-soft) is used by three things only: the primary button of a page, the marker of a change, and the current place in a menu. (The small logo is the brand's own mark.)
//   3. No glow, no radar, no crosshair marks, no bracket labels, no grid behind the page.
// The pages themselves are checked in a browser in e2e/rr33.e2e.ts; this file reads the styles and the code.

const css = readFileSync("src/app/globals.css", "utf8");
const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");

/** Every rule of the stylesheet, nested ones included: its selector and its declarations. */
export function rules(source: string): { selector: string; body: string }[] {
  return [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2] }));
}

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(path).isDirectory() ? walk(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
const code = walk("src/app");

/** The only places that use the mono: a web address as written, and the name of a source under a claim. */
const MONO_ALLOWED = [".as-written", ".b-source"];

/** What may use the orange. Each is a place in the owner's list; the logo is the brand's mark. */
const ORANGE_ALLOWED = [
  ".logo",
  ".navi[aria-current]",
  ".view-tabs a[aria-current]",
  ".change-dot",
  ".changed-line",
  ".piece-pair > .piece-new",
];

describe("no capitals and no mono, except where the round allows", () => {
  it("sets no text in capitals by the styles", () => {
    const found = rules(stripped).filter(({ body }) => /text-transform:\s*uppercase/.test(body));
    expect(found.map((r) => r.selector)).toEqual([]);
  });

  it("uses the mono font only for the allowed places", () => {
    const found = rules(stripped).filter(({ body }) => /font-family:\s*var\(--font-mono\)/.test(body));
    expect(found.flatMap((r) => r.selector.split(",").map((s) => s.trim())).sort()).toEqual([...MONO_ALLOWED].sort());
  });

  it("asks for no capitals and no mono in the code of a page", () => {
    const found = code.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, i) => (/\buppercase\b|font-mono|textTransform|JetBrains/.test(line) && !line.trim().startsWith("//") ? [`${file}:${i + 1}`] : [])),
    );
    expect(found).toEqual([]);
  });
});

describe("the orange is for three things", () => {
  it("is used in the styles by the allowed selectors only", () => {
    const found = rules(stripped)
      .filter(({ body }) => /var\(--accent(-soft)?\)/.test(body))
      .flatMap((r) => r.selector.split(",").map((s) => s.trim()))
      // The tokens' own blocks and a button's colour are where orange is made and handed out.
      .filter((selector) => !/^(:root|\[data-theme|html)/.test(selector) && !selector.includes("@theme"));
    expect(found.filter((selector) => !ORANGE_ALLOWED.includes(selector))).toEqual([]);
  });

  it("is used in the code of a page by the primary button only", () => {
    const found = code.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, i) => (/(?<![-\w])(bg|text|border|ring|decoration|fill|stroke|outline)-accent(?![-\w])/.test(line) && !line.trim().startsWith("//") ? [`${file}:${i + 1}`] : [])),
    );
    expect(found).toEqual(["src/app/styles.ts:6"]);
    expect(readFileSync("src/app/styles.ts", "utf8").split("\n")[5]).toContain("export const button = ");
  });

  it("is not the colour of a link, of the focus ring or of a checkbox", () => {
    expect(css).toMatch(/--focus-ring:\s*var\(--ink\)/);
    expect(readFileSync("src/app/styles.ts", "utf8")).toMatch(/export const link = "[^"]*"/);
    expect(readFileSync("src/app/styles.ts", "utf8").match(/export const link = "([^"]*)"/)![1]).not.toContain("accent");
  });
});

describe("what is gone", () => {
  it("has no glow, no radar, no crosshair marks, no bracket labels and no grid behind the page", () => {
    // RR-35: the only mask is the straight fade at the edge of the scrolling list of a report's parts.
    expect(stripped).not.toMatch(/radar|op-tick|op-sphere|op-glow|crosshair|keyframes\s+op-in|radial-gradient|mask-image:[ \t]*(?![ \t]|linear-gradient)|box-shadow:\s*0 0 \d+px/);
    expect(stripped).not.toMatch(/content:\s*"\[/);
    expect(stripped).not.toMatch(/background-size:\s*(32|40)px (32|40)px/);
    expect(code.some((f) => f.endsWith("Radar.tsx"))).toBe(false);
  });

  it("has no motion on load: no animation, and a transition only on a hover or an open, in 150 ms or less", () => {
    // The one animation is a view fading in when the visitor goes to another view: an open state.
    const animated = rules(stripped).filter(({ body }) => /animation:\s*(?!none)\S/.test(body));
    expect(animated.map((r) => r.selector)).toEqual(["[data-moved] .view:not(.view-off)"]);
    expect(animated[0].body).toMatch(/animation:\s*view-in 0\.15s/);
    for (const { selector, body } of rules(stripped)) {
      const found = /transition:\s*([^;]+);/.exec(body);
      if (found && !found[1].startsWith("none")) expect(Number(/(\d*\.?\d+)s/.exec(found[1])![1]), selector).toBeLessThanOrEqual(0.15);
    }
  });

  it("sets every card at a 1 px line and a 10 px corner, a button at 8 px and 36 px high", () => {
    const get = (selector: string) => rules(stripped).filter((r) => r.selector === selector).map((r) => r.body).join("\n");
    expect(get(".ui-card")).toMatch(/border:\s*1px solid var\(--border\)/);
    expect(get(".ui-card")).toMatch(/border-radius:\s*var\(--radius-lg\)/);
    expect(css).toMatch(/--radius-lg:\s*10px/);
    expect(css).toMatch(/--radius-md:\s*8px/);
    expect(css).toMatch(/--control-md:\s*36px/);
    expect(get(".ui-btn")).toMatch(/border-radius:\s*var\(--radius-md\)/);
    expect(get(".ui-btn")).toMatch(/min-height:\s*var\(--control-md\)/);
  });
});
