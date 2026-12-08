"use client";

import Link from "next/link";
import "./globals.css";
import { ErrorPanel } from "./ErrorPanel";
import { Shell } from "./Frame";
import { button, quietButton } from "./styles";
import { ERROR_PAGES, UI } from "./wording";

// The last error page (RR-11, part C5): used only when the layout itself fails, so it draws its own html and body, and the same styles as every page.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <title>{`${ERROR_PAGES.errorTitle} - ${UI.title}`}</title>
        <Shell pathname="">
          <ErrorPanel title={ERROR_PAGES.errorTitle} body={ERROR_PAGES.errorBody}>
            <button type="button" className={button} onClick={() => retry()}>
              {ERROR_PAGES.retry}
            </button>
            <Link href="/samples" className={quietButton}>
              {ERROR_PAGES.samples}
            </Link>
          </ErrorPanel>
        </Shell>
      </body>
    </html>
  );
}
