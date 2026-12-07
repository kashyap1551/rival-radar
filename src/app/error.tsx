"use client";

import Link from "next/link";
import { ErrorPanel } from "./ErrorPanel";
import { button, quietButton } from "./styles";
import { ERROR_PAGES } from "./wording";

// The general error page (RR-11, part C5): when a page fails while it is drawn, the visitor sees this and never a blank page or a stack trace. The error itself is not shown (the server log has it).
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <ErrorPanel title={ERROR_PAGES.errorTitle} body={ERROR_PAGES.errorBody}>
      <button type="button" className={button} onClick={() => retry()}>
        {ERROR_PAGES.retry}
      </button>
      <Link href="/samples" className={quietButton}>
        {ERROR_PAGES.samples}
      </Link>
    </ErrorPanel>
  );
}
