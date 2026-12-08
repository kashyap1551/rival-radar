import { printKept, printQuote } from "@/lib/brief/print";
import { REPORT_VIEW } from "../../wording";

// The printed appendix is shorter than the page it prints (RR-14b, part E). Print only: the screen and the downloaded files keep everything. Both parts below put the whole thing in
// the page and let the print leave some of it out.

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

/** A list: all of it on the screen; on paper 5 of its items, the ones the brief or a battlecard links to among them, then how many more there are. */
export function ShortList<T>({ items, keyOf, linked, className, children }: { items: readonly T[]; keyOf: (item: T, i: number) => React.Key; linked?: (item: T) => boolean; className: string; children: (item: T, i: number) => React.ReactNode }) {
  const kept = printKept(items, linked);
  const more = kept.filter((keep) => !keep).length;
  return (
    <ul className={className}>
      {items.map((item, i) => (
        <li key={keyOf(item, i)} className={kept[i] ? "wrap-anywhere" : "wrap-anywhere print:hidden"}>
          {children(item, i)}
        </li>
      ))}
      {more > 0 ? <li className="hidden text-sm text-muted print:list-item">{REPORT_VIEW.printMore(more)}</li> : null}
    </ul>
  );
}
