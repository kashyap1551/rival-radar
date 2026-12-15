"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Proof } from "@/lib/report/proof";
import { pill, quietButton } from "../../styles";
import { PROOF_VIEW as WORDS, REPORT_VIEW } from "../../wording";
import { Source } from "./PrintShort";

// The proof of one claim, beside the report (RR-24, part C): on a computer a panel at the right, with the report still in view; under 1024 px the whole screen, with the way back at
// its top. Escape, its button and Back close it. Up and Down move along the list that the claim was opened from. It is never printed: on paper every claim has its proof under it.

const WIDE = "(min-width: 64rem)";

function useWide() {
  return useSyncExternalStore(
    (listener) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", listener);
      return () => query.removeEventListener("change", listener);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

function Side({ label, quote, url, capturedAt, language }: { label: string | null; quote: string; url: string; capturedAt: string; language?: string }) {
  return (
    <div className="mt-4">
      {label ? <p className="font-medium">{label}</p> : null}
      <blockquote className="mt-1 border-l-2 border-edge pl-3 text-muted wrap-anywhere">{quote}</blockquote>
      {language ? <p className="mt-1 text-muted">{REPORT_VIEW.quoteLanguage(language)}</p> : null}
      <Source url={url} capturedAt={capturedAt} fromArchive={url.includes("web.archive.org")} />
      <p className="mt-2">
        <a href={url} target="_blank" rel="noopener noreferrer" className={quietButton}>
          {WORDS.openSource}
        </a>
      </p>
    </div>
  );
}

export function EvidencePanel({ proof, previous, next, onStep, onClose }: { proof: Proof; previous: string | null; next: string | null; onStep: (id: string) => void; onClose: () => void }) {
  const wide = useWide();
  const box = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { claim, change, field } = proof;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  // The next claim starts at the top of the panel.
  useEffect(() => {
    box.current?.scrollTo(0, 0);
  }, [claim.id]);

  // On a computer the report makes room for the panel. On a narrow screen the panel covers it, and what is covered cannot be reached.
  useEffect(() => {
    const shell = document.querySelector(".shell");
    if (wide) document.body.setAttribute("data-proof-open", "");
    else shell?.setAttribute("inert", "");
    return () => {
      document.body.removeAttribute("data-proof-open");
      shell?.removeAttribute("inert");
    };
  }, [wide]);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => (event.key === "Escape" ? onClose() : undefined);
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [onClose]);

  const step = (id: string | null) => (id ? onStep(id) : undefined);
  const arrows = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    step(event.key === "ArrowUp" ? previous : next);
  };

  return createPortal(
    <div ref={box} role="dialog" aria-modal={!wide} aria-labelledby="h-proof" className="proof-panel no-print" onKeyDown={arrows}>
      <p>
        <button type="button" className={quietButton} onClick={onClose}>
          {wide ? WORDS.close : WORDS.back}
        </button>
      </p>
      <div aria-live="polite">
        <h2 ref={heading} id="h-proof" tabIndex={-1} className="mt-4 text-lg font-semibold wrap-anywhere">
          {claim.competitor}
          {field ? <span className="block text-sm font-medium text-muted">{field}</span> : null}
        </h2>
        <p className="mt-3 wrap-anywhere">
          {claim.text}
          {claim.kind === "reading" ? <span className={`ml-2 ${pill}`}>{REPORT_VIEW.reading}</span> : null}
        </p>
        <div className="text-sm">
          {change ? <Side label={REPORT_VIEW.quoteBefore} quote={change.before.quote} url={change.before.sourceUrl} capturedAt={change.before.capturedAt} /> : null}
          <Side label={change ? REPORT_VIEW.quoteAfter : null} quote={claim.quote} url={claim.sourceUrl} capturedAt={claim.capturedAt} language={claim.quoteLanguage} />
        </div>
      </div>
      <div className="mt-6 border-t border-edge pt-4">
        <div className="flex flex-wrap gap-3">
          {/* Not `disabled` at an end of the list: a button that has the focus would lose it. */}
          <button type="button" className={quietButton} aria-disabled={!previous} onClick={() => step(previous)}>
            {WORDS.previous}
          </button>
          <button type="button" className={quietButton} aria-disabled={!next} onClick={() => step(next)}>
            {WORDS.next}
          </button>
        </div>
        {wide ? <p className="mt-2 text-sm text-muted">{WORDS.keys}</p> : null}
      </div>
    </div>,
    document.body,
  );
}
