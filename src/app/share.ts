import type { Metadata } from "next";
import { HOME, UI } from "./wording";

/** The picture of src/app/opengraph-image.tsx: its address, size and alt text. A page that sets its own `openGraph` would lose the picture the file gives, so every page names it again. */
export const SHARE_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: `${UI.title}: ${HOME.headline}` } as const;

// RR-29: the title, description and address that a chat or a social site shows when a page's address is pasted. A page's own metadata is built here so that its title is the one in the browser tab, its description
// is its own where it has one (a sample's idea) and the site's otherwise, and the picture (src/app/opengraph-image.tsx) and the site's name are never lost by a page that sets its own.
export function share(title: string, path: string, description: string = UI.subheading): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: UI.title, title, description, url: path, images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
  };
}
