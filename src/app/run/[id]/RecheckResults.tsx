import { dateInWords } from "@/lib/facts/words";
import { statusOf } from "@/lib/recheck/status";
import type { Recheck, RecheckPage } from "@/lib/report/types";
import { card, link, pill } from "../../styles";
import { RECHECK_VIEW as WORDS, REPORT_VIEW } from "../../wording";
import { ShortList } from "./PrintShort";

// What a re-check found (RR-20, part B): for each page "No change since {date}", the changed lines as they are written, or why it was not compared. A changed line is marked with the
// word "Changed" and an amber mark; the colour never says it alone. Nothing here says what a change means.

/** One page of a re-check, or of the weekly check of a sample (RR-21). */
export function PageResult({ page }: { page: RecheckPage }) {
  const status = statusOf(page);
  const archived = page.savedUrl?.includes("web.archive.org");
  return (
    <div className="mt-3" data-page={page.page} data-status={status}>
      <p className="text-sm wrap-anywhere">
        <span className="font-medium">{WORDS.page[page.page]}</span>{" "}
        <a href={page.url} target="_blank" rel="noopener noreferrer" className={`${link} as-written`}>
          {page.url}
        </a>
      </p>
      {status === "unread" ? <p className="mt-1 text-sm wrap-anywhere">{page.problem}</p> : null}
      {status === "same" ? <p className="mt-1 text-sm">{WORDS.noChange(dateInWords(page.savedAt!))}</p> : null}
      {page.cut ? <p className="mt-1 text-sm text-muted">{WORDS.cut}</p> : null}
      {page.lines.length > 0 ? (
        <ShortList items={page.lines} keyOf={(_, i) => i} className="mt-2 space-y-3">
          {(line) => (
            <div className="changed-line">
              <p>
                <span className={pill}>{WORDS.changed}</span>
              </p>
              <dl className="mt-1">
                <dt className="meta text-sm text-muted">
                  {WORDS.before(dateInWords(page.savedAt!))}
                  {archived ? (
                    <>
                      {" "}
                      <a href={page.savedUrl!} target="_blank" rel="noopener noreferrer" className={link}>
                        {REPORT_VIEW.archiveCopy}
                      </a>
                    </>
                  ) : null}
                </dt>
                <dd className="wrap-anywhere" data-side="before">
                  {line.before ?? <span className="text-muted">{WORDS.notThen}</span>}
                </dd>
                <dt className="meta mt-1 text-sm text-muted">{WORDS.after(dateInWords(page.readAt!))}</dt>
                <dd className="wrap-anywhere" data-side="after">
                  {line.after ?? <span className="text-muted">{WORDS.notNow}</span>}
                </dd>
              </dl>
            </div>
          )}
        </ShortList>
      ) : null}
      {page.otherLines > 0 ? <p className="mt-2 text-sm text-muted">{WORDS.others(page.otherLines)}</p> : null}
    </div>
  );
}

/** `anchor`: the name that links go to. The printed copy has none, so that no name is on the page twice. */
export function RecheckResults({ recheck, anchor }: { recheck: Recheck; anchor?: string }) {
  const heading = anchor ? `h-${anchor}` : undefined;
  return (
    <section id={anchor} aria-labelledby={heading} className={`${card} mt-6`}>
      <h2 id={heading} className="section-name text-xl font-semibold">
        {WORDS.title}
      </h2>
      <p className="mt-1 text-sm text-muted">{WORDS.checkedOn(dateInWords(recheck.checkedAt))}</p>
      {recheck.competitors.map(({ competitor, pages }) => (
        <div key={competitor} className="mt-5" data-competitor={competitor}>
          <h3 className="font-medium">{competitor}</h3>
          {pages.length === 0 ? <p className="mt-1 text-sm">{WORDS.noPages}</p> : null}
          {pages.map((page) => (
            <PageResult key={page.page} page={page} />
          ))}
        </div>
      ))}
    </section>
  );
}
