import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Frame } from "./Frame";
import { THEME_SCRIPT } from "./theme";
import { UI } from "./wording";

// Inter is downloaded when the site is built and served by the site itself: a visitor's browser asks no other host for it. Every page is set in it (RR-16), and the printed pages need it (RR-14b):
// without it a computer that does not have Inter uses a wider font, and a printed sheet spills onto a second page. "latin-ext" holds the rupee sign.
const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });
// The mono of the "Operator" look (RR-19, part C1), loaded the same way: headlines, labels, navigation, buttons, status lines and a report's page title, on the screen only.
const mono = JetBrains_Mono({ subsets: ["latin", "latin-ext"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: UI.title,
  description: UI.subheading,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme is set before React starts, by the script in <head> (RR-18): the server cannot know the visitor's choice.
    <html lang="en" className={`h-full antialiased ${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <Frame>{children}</Frame>
      </body>
    </html>
  );
}
