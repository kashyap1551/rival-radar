import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

// RR-26, part D (beside tests/readme.test.ts, which holds the parts and the plain statements): the README is the first page a visitor to the repository reads, and a hiring manager may read nothing else. Every link to a file in the repository must reach a file, every
// picture must have alt text and be small, and the two links to the live site must be the real ones. Nothing here goes to the network.

const FILE = "README.md";
const text = readFileSync(FILE, "utf8");
const LIVE = "https://rival-radar-olive.vercel.app";
const MAX_PICTURE_BYTES = 300 * 1024;

type Link = { alt: string; target: string; picture: boolean; line: number };

const links: Link[] = text.split("\n").flatMap((line, i) =>
  [...line.matchAll(/(!?)\[([^\]]*)\]\(([^)\s]+)\)/g)].map((m) => ({ picture: m[1] === "!", alt: m[2], target: m[3], line: i + 1 })),
);

const local = (link: Link) => !/^(https?:|mailto:|#)/.test(link.target);
const pathOf = (link: Link) => join(dirname(FILE), decodeURIComponent(link.target.split("#")[0]));

describe("the README", () => {
  it("has links to read", () => {
    expect(links.length).toBeGreaterThan(5);
  });

  it("links only to files that exist in the repository", () => {
    const missing = links.filter(local).filter((link) => !existsSync(pathOf(link))).map((link) => `line ${link.line}: ${link.target}`);
    expect(missing).toEqual([]);
  });

  it("has alt text on every picture, and every picture under 300 KB", () => {
    const pictures = links.filter((link) => link.picture);
    expect(pictures.length).toBeGreaterThan(0);
    expect(pictures.filter((p) => p.alt.trim().length < 10).map((p) => `line ${p.line}: ${p.target}`), "a picture needs alt text").toEqual([]);
    const big = pictures.filter(local).filter((p) => existsSync(pathOf(p)) && statSync(pathOf(p)).size > MAX_PICTURE_BYTES).map((p) => `line ${p.line}: ${p.target}`);
    expect(big).toEqual([]);
  });

  it("names the live site and the demo, which needs no code", () => {
    expect(text).toContain(`${LIVE}`);
    expect(text).toContain(`${LIVE}/samples`);
  });

  it("no longer says that the site is not deployed", () => {
    expect(text).not.toMatch(/not deployed/i);
  });
});
