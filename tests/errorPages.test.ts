import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ErrorPage from "@/app/error";
import GlobalError from "@/app/global-error";
import NotFound, { metadata } from "@/app/not-found";
import { ERROR_PAGES } from "@/app/wording";

// RR-11, part C5: the 404 page and the two error pages. A visitor sees plain words and a way back to the samples, and never an error message or a stack.

const failure = Object.assign(new Error("Cannot read properties of undefined (reading 'secret')"), { digest: "d1g3st" });
const markers = [failure.message, "Cannot read properties", "digest", "d1g3st", "at Object", "node_modules", ".tsx:"];

/** Every element in a tree of elements, with the children of components not drawn (a page is shallow here). */
function elements(node: ReactNode): ReactElement<{ children?: ReactNode; onClick?: () => void; href?: string }>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<{ children?: ReactNode; onClick?: () => void; href?: string }>;
  return [element, ...elements(element.props.children)];
}

describe("the wording of the error pages", () => {
  it("is plain English in sentence case, with no emoji, no exclamation mark and no word of a stack", () => {
    for (const [key, text] of Object.entries(ERROR_PAGES)) {
      expect(text.charAt(0), key).toBe(text.charAt(0).toUpperCase());
      expect(text, key).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(text, key).not.toContain("!");
      expect(text.toLowerCase(), key).not.toMatch(/stack|exception|undefined|500|internal/);
    }
  });
});

describe("the 404 page", () => {
  const html = renderToStaticMarkup(NotFound());

  it("says the page was not found and leads back to the samples first, then to the home page", () => {
    expect(html).toContain(ERROR_PAGES.notFoundTitle);
    expect(html).toContain(ERROR_PAGES.notFoundBody);
    const links = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
    expect(links).toEqual(["/samples", "/"]);
    expect(html).toContain(ERROR_PAGES.samples);
    expect(html).toContain(ERROR_PAGES.home);
  });

  it("is a page with one heading and a title of its own, in the site's style (the same tokens as the other pages)", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/class="[^"]*bg-accent[^"]*"/);
    expect(html).toMatch(/class="[^"]*text-muted[^"]*"/);
    expect(String(metadata.title)).toContain(ERROR_PAGES.notFoundTitle);
  });
});

describe("the general error page", () => {
  const retry = vi.fn();
  const page = ErrorPage({ error: failure, retry });
  const html = renderToStaticMarkup(page);

  it("says something went wrong in plain words, with a way back to the samples, and shows nothing of the error", () => {
    expect(html).toContain(ERROR_PAGES.errorTitle);
    expect(html).toContain(ERROR_PAGES.errorBody);
    expect(html).toContain('href="/samples"');
    for (const marker of markers) expect(html, marker).not.toContain(marker);
  });

  it("offers Try again, and the button calls the retry it was given", () => {
    expect(html).toContain(`>${ERROR_PAGES.retry}<`);
    const button = elements(page).find((element) => element.type === "button");
    expect(button).toBeDefined();
    button!.props.onClick!();
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe("the page for a failed layout", () => {
  const retry = vi.fn();
  const page = GlobalError({ error: failure, retry });
  const html = renderToStaticMarkup(page);

  it("draws its own html and body, with a link back to the samples, and shows nothing of the error", () => {
    expect(html.startsWith('<html lang="en"')).toBe(true);
    expect(html).toContain("<body");
    expect(html).toContain(ERROR_PAGES.errorTitle);
    expect(html).toMatch(/<a [^>]*href="\/samples"/);
    expect(html).not.toContain("<script");
    for (const marker of markers) expect(html, marker).not.toContain(marker);
  });

  it("offers Try again, and the button calls the retry it was given", () => {
    const button = elements(page).find((element) => element.type === "button");
    expect(button).toBeDefined();
    button!.props.onClick!();
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
