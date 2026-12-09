import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// RR-25, part F (docs/qa-kit/ui-polish-check.md): a rule that moves every property at once (`transition: all`) animates things nobody meant to move, and costs the page a repaint of all of them.
// Name the properties that change. This reads the styles and the page code; it runs nothing.

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(css|tsx?)$/.test(name) ? [path] : [];
  });

const BANNED = [/transition(-property)?\s*:\s*all\b/i, /will-change\s*:\s*all\b/i, /\btransition-all\b/, /\[transition:\s*all/i];

describe("the polish check", () => {
  const files = walk("src");

  it("reads the styles and the page code", () => {
    expect(files.some((f) => f.endsWith("globals.css"))).toBe(true);
    expect(files.length).toBeGreaterThan(100);
  });

  it("has no rule that moves every property at once", () => {
    const found = files.flatMap((file) => readFileSync(file, "utf8").split("\n").flatMap((line, i) => (BANNED.some((rule) => rule.test(line)) ? [`${file}:${i + 1}: ${line.trim()}`] : [])));
    expect(found, "Name the properties that change, for example `transition: transform 0.12s ease-out`").toEqual([]);
  });

  it("gives a button a pressed state and a table its steady numbers, on a screen only", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(/\.ui-btn:active:not\(:disabled\)/);
    expect(css).toMatch(/table,\s*\.move-figure,\s*\.stat-number,\s*\.b-number\s*\{\s*font-variant-numeric: tabular-nums/);
  });
});
