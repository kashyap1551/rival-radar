import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

// RR-26, part D (beside tests/readme.test.ts, which holds the parts and the plain statements): the README is the first page a visitor to the repository reads, and a hiring manager may read nothing else. Every link to a file in the repository must reach a file, every
// picture must have alt text and be small, and the two links to the live site must be the real ones. Nothing here goes to the network.

// The README and the three documents its long sections moved into (RR-27): the same checks for each.
const FILES = ["README.md", "docs/HOW-IT-WORKS.md", "docs/QUALITY.md", "docs/LIMITS.md"];
const FILE = "README.md";
const text = readFileSync(FILE, "utf8");
const LIVE = "https://rival-radar-olive.vercel.app";
const MAX_PICTURE_BYTES = 300 * 1024;

type Link = { file: string; alt: string; target: string; picture: boolean; line: number };

const links: Link[] = FILES.flatMap((file) =>
  readFileSync(file, "utf8")
    .split("\n")
    .flatMap((line, i) => [...line.matchAll(/(!?)\[([^\]]*)\]\(([^)\s]+)\)/g)].map((m) => ({ file, picture: m[1] === "!", alt: m[2], target: m[3], line: i + 1 }))),
);

const local = (link: Link) => !/^(https?:|mailto:|#)/.test(link.target);
const pathOf = (link: Link) => join(dirname(link.file), decodeURIComponent(link.target.split("#")[0]));

describe("the README", () => {
  it("has links to read", () => {
    expect(links.length).toBeGreaterThan(5);
  });

  it("links only to files that exist in the repository", () => {
    const missing = links.filter(local).filter((link) => !existsSync(pathOf(link))).map((link) => `${link.file} line ${link.line}: ${link.target}`);
    expect(missing).toEqual([]);
  });

  it("has alt text on every picture, and every picture under 300 KB", () => {
    const pictures = links.filter((link) => link.picture);
    expect(pictures.length).toBeGreaterThan(0);
    expect(pictures.filter((p) => p.alt.trim().length < 10).map((p) => `${p.file} line ${p.line}: ${p.target}`), "a picture needs alt text").toEqual([]);
    const big = pictures.filter(local).filter((p) => existsSync(pathOf(p)) && statSync(pathOf(p)).size > MAX_PICTURE_BYTES).map((p) => `${p.file} line ${p.line}: ${p.target}`);
    expect(big).toEqual([]);
  });

  it("names the live site and the demo, which needs no code", () => {
    expect(text).toContain(`${LIVE}`);
    expect(text).toContain(`${LIVE}/samples`);
  });

  it("is short: 120 lines or fewer, with one picture at the top and a footer line (RR-27)", () => {
    const lines = text.trimEnd().split("\n");
    expect(lines.length).toBeLessThanOrEqual(120);
    expect(lines.findIndex((l) => l.startsWith("![")), "the picture comes before the first section").toBeLessThan(lines.findIndex((l) => l.startsWith("## ")));
    expect(lines.at(-1)).toBe("Built by Chinmay Kashyap as a product portfolio project, with Claude Code as the builder.");
  });

  it("keeps in docs/ what it moved there, and links each of the three", () => {
    for (const file of ["docs/HOW-IT-WORKS.md", "docs/QUALITY.md", "docs/LIMITS.md"]) {
      expect(existsSync(file), file).toBe(true);
      expect(text, file).toContain(`](${file})`);
    }
  });

  it("no longer says that the site is not deployed", () => {
    expect(text).not.toMatch(/not deployed/i);
  });
});
