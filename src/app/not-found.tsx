import type { Metadata } from "next";
import Link from "next/link";
import { ErrorPanel } from "./ErrorPanel";
import { button, quietButton } from "./styles";
import { ERROR_PAGES, UI } from "./wording";

export const metadata: Metadata = { title: `${ERROR_PAGES.notFoundTitle} - ${UI.title}` };

// The 404 page (RR-11, part C5): in the site's style, with the way back to the samples first.
export default function NotFound() {
  return (
    <ErrorPanel title={ERROR_PAGES.notFoundTitle} body={ERROR_PAGES.notFoundBody}>
      <Link href="/samples" className={button}>
        {ERROR_PAGES.samples}
      </Link>
      <Link href="/" className={quietButton}>
        {ERROR_PAGES.home}
      </Link>
    </ErrorPanel>
  );
}
