import { printKept, printQuote } from "@/lib/brief/print";
import { dateInWords } from "@/lib/facts/words";
import { link } from "../../styles";
import { REPORT_VIEW } from "../../wording";

// The printed appendix is shorter than the page it prints (RR-14b, part E). Print only: the screen and the downloaded files keep everything. Both parts below put the whole thing in
// the page and let the print leave some of it out.

/** The page that words were read on, and the day. */
export function Source({ url, capturedAt, fromArchive }: { url: string; capturedAt: string; fromArchive?: boolean }) {
  return (
    <p className="mt-1 text-sm text-muted wrap-anywhere">
      {(fromArchive ? REPORT_VIEW.copyDated : REPORT_VIEW.readOn)(dateInWords(capturedAt))}{" "}
      <a href={url} target="_blank" rel="noopener noreferrer" className={link}>
        {url}
      </a>
      {fromArchive ? ` ${REPORT_VIEW.archiveCopy}` : ""}
    </p>
  );
}

/** The words a claim rests on: whole on the screen, at most 300 characters on paper. */
export function Quote({ text, className }: { text: string; className: string }) {
  const short = printQuote(text);
  return (
    <blockquote className={className}>
      {short === text ? (
        text
      ) : (
        <>
          <span className="print:hidden">{text}</span>
          <span className="hidden print:inline">{short}</span>
        </>
      )}
    </blockquote>
  );
}

/** A list: all of it on the screen; on paper 5 of its items, then how many more there are. Not for a list of claims: every claim is printed with its proof (RR-24, part D). */
export function ShortList<T>({ items, keyOf, className, children, ...rest }: { items: readonly T[]; keyOf: (item: T, i: number) => React.Key; className: string; children: (item: T, i: number) => React.ReactNode; "data-claim-list"?: boolean }) {
  const kept = printKept(items);
  const more = kept.filter((keep) => !keep).length;
  return (
    <ul className={className} {...rest}>
      {items.map((item, i) => (
        <li key={keyOf(item, i)} className={kept[i] ? "wrap-anywhere" : "wrap-anywhere print:hidden"}>
          {children(item, i)}
        </li>
      ))}
      {more > 0 ? <li className="hidden text-sm text-muted print:list-item">{REPORT_VIEW.printMore(more)}</li> : null}
    </ul>
  );
}
