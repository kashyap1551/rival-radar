import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { UI } from "./wording";

// Inter is downloaded when the site is built and served by the site itself: a visitor's browser asks no other host for it. The brief and the battlecards are set in it (RR-14b):
// without it a computer that does not have Inter uses a wider font, and a printed sheet spills onto a second page. "latin-ext" holds the rupee sign.
const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: UI.title,
  description: UI.subheading,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${inter.variable}`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
