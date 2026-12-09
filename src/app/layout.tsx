import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Frame } from "./Frame";
import { THEME_SCRIPT } from "./theme";
import { UI } from "./wording";

// Geist is downloaded when the site is built and served by the site itself: a visitor's browser asks no other host for it (RR-33, the calm look; Inter before it, RR-16). Every page is set in it,
// and the printed pages need it (RR-14b): without it a computer that does not have Geist uses another font, and a printed sheet can spill onto a second page. "latin-ext" holds the rupee sign.
const geist = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-geist", display: "swap" });
// Geist Mono is for web addresses, the names of sources under a claim, and numbers in code-like places only (tests/calm.test.ts).
const mono = Geist_Mono({ subsets: ["latin", "latin-ext"], variable: "--font-geist-mono", display: "swap" });

// RR-29: what a chat or a social site shows when an address of the site is pasted. The picture is src/app/opengraph-image.tsx. Every page keeps its own title (set in its own file); the rest comes from here.
// metadataBase makes the picture's and the page's address whole. On Vercel it is the project's production address (Vercel sets the variable). If a build has no such variable it is still the live address, never "localhost", so a
// page shared from the site cannot point at a computer that is not the visitor's; only `npm run dev` uses this computer's.
const LIVE = "https://rival-radar-olive.vercel.app";
const BASE = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.NODE_ENV === "production" ? LIVE : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(BASE),
  title: UI.title,
  description: UI.subheading,
  openGraph: { type: "website", siteName: UI.title, title: UI.title, description: UI.subheading },
  twitter: { card: "summary_large_image", title: UI.title, description: UI.subheading },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme is set before React starts, by the script in <head> (RR-18): the server cannot know the visitor's choice.
    <html lang="en" className={`h-full antialiased ${geist.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <Frame>{children}</Frame>
      </body>
    </html>
  );
}
