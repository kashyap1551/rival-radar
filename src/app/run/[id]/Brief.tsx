import { viewHref } from "@/lib/report/views";
import { buildBrief, type Brief as BriefData, type Corner, type Ladder, type MarketMap } from "@/lib/brief/brief";
import { money } from "@/lib/brief/money";
import { footerText } from "@/lib/brief/print";
import { shortAudience, type Profile } from "@/lib/brief/profile";
import { countsAgainst, shownVerdict } from "@/lib/brief/verdict";
import { dateInWords } from "@/lib/facts/words";
import { COUNTRY_NAMES } from "@/lib/intake/types";
import type { Report } from "@/lib/report/types";
import { BRIEF_VIEW as WORDS, CARE_VIEW, RUN, UI } from "../../wording";
import { Matters } from "./Matters";

// The brief (RR-14, part B): two pages before everything else, on the page and in the PDF. What they say is worked out in src/lib/brief; this file only draws it. The look is in
// globals.css under "The brief". Every line links to the claim in the evidence below that it rests on.

export const claimAnchor = (id: string) => `claim-${id}`;
export const lessonAnchor = (id: string) => `lesson-${id}`;

export const Mark = ({ show }: { show: boolean }) => (show ? <span className="b-mark">{WORDS.readingMark}</span> : null);

/** Hands out true once: the first quote of a card or a row carries the mark that says a quote opens (RR-35). */
export function firstOnly() {
  let first = true;
  return () => {
    const now = first;
    first = false;
    return now;
  };
}

/** A quote's link. Only the first one of a card or row is underlined (dotted); the others show it when pointed at or focused, and all show it on a screen that cannot point. */
export const Source = ({ id, children, lead }: { id: string | null | undefined; children: React.ReactNode; lead?: boolean }) =>
  id ? (
    <a href={`#${claimAnchor(id)}`} className={lead ? "b-claim b-lead" : "b-claim"}>
      {children}
    </a>
  ) : (
    <>{children}</>
  );

export function SheetFooter({ idea, page }: { idea: string; page: number }) {
  return (
    <p className="sheet-footer" aria-hidden="true">
      {footerText(idea)} {page}
    </p>
  );
}

function Head({ report, brief }: { report: Report; brief: BriefData }) {
  // Checked again here, so that a line from a file or from an older rule is never shown unchecked.
  const verdict = shownVerdict(report, brief);
  return (
    <header className="b-head">
      <p className="b-product">{UI.title}</p>
      <ul className="b-pills">
        <li>{report.mode === "brief" ? RUN.brief : RUN.full}</li>
        <li>{report.countries.map((code) => COUNTRY_NAMES[code]).join(", ")}</li>
        <li>{dateInWords(report.createdAt)}</li>
      </ul>
      <p className="b-idea">{report.idea}</p>
      {verdict ? (
        <div className="b-verdict not-print:hidden" data-verdict="">
          <h3 className="b-label">{WORDS.verdictTitle}</h3>
          <p className="b-verdict-line">{verdict}</p>
          {countsAgainst(verdict, brief.tally).map((words) => (
            <p key={words} className="b-against">
              {words}
            </p>
          ))}
          <p className="b-note">{WORDS.verdictNote} {CARE_VIEW.lineLimit}</p>
        </div>
      ) : null}
      {/* On the screen the page's own headline, above the tabs, already says the verdict, or else this line; saying it twice one scroll apart was RR-51's first finding. The paper has no such headline. */}
      <p className={verdict ? "b-headline" : "b-headline not-print:hidden"}>{brief.headline}</p>
      {/* Said under the page's own headline on the screen (Answer.tsx); here it is for the paper. */}
      {brief.second ? <p className="b-second not-print:hidden">{brief.second}</p> : null}
    </header>
  );
}

/** From six companies on, the paper's first page is full: the card of what changed stands at the top of the second page instead (RR-83). */
const MANY_COMPANIES = 6;

function Cards({ cards, moved }: { cards: BriefData["cards"]; moved?: boolean }) {
  if (cards.length === 0) return null;
  return (
    <ul className="b-cards">
      {cards.map((card) => {
        const lead = firstOnly();
        // What changed is listed in full above the cards on the screen.
        const change = card.id === "change";
        return (
          <li key={card.id} className={change ? (moved ? "b-card hidden" : "b-card not-print:hidden") : "b-card"} data-card={card.id} data-moved={change && moved ? "" : undefined}>
            <h3 className="b-label">{card.title}</h3>
            <p>
              <span className={card.id === "change" ? "b-number b-number-name" : "b-number"}>{card.value}</span> <span className="b-caption">{card.caption}</span>
            </p>
            {/* On the screen each company is a line of its own, not one long sentence (RR-89); paper keeps the line, which its page has room for. */}
            <p className="b-source">
              {card.source}{" "}
              {card.links.map((link, i) => (
                <span key={`${link.claimId}-${i}`} className="not-print:block">
                  {i > 0 ? <span className="hidden print:inline">, </span> : null}
                  <Source id={link.claimId} lead={lead()}>{link.label}</Source>
                  {link.detail ? ` (${link.detail})` : ""}
                </span>
              ))}
              {card.note ? <span className="no-print not-print:mt-1 not-print:block">{card.note}</span> : null}
              {card.note && card.paperNote === undefined ? <span className="hidden print:inline">{`. ${card.note}`}</span> : null}
              {card.paperNote ? <span className="hidden print:inline">{`. ${card.paperNote}`}</span> : null}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function entryCell(row: Profile, lead: boolean, large: boolean, offer: boolean, unmatched: boolean, other: string | undefined, printed: string | undefined) {
  if (unmatched)
    return (
      <a href={viewHref("pricing")} className="b-link b-said">
        {printed ?? CARE_VIEW.sumsCell}
      </a>
    );
  if (!row.entry) return <Dash />;
  const { entry } = row;
  return (
    <>
      <Source id={entry.claimId} lead={lead}>{entry.perYear === null ? WORDS.noPeriod(money(entry.currency, entry.value)) : WORDS.aYear(money(entry.currency, entry.perYear), entry.perSeat)}</Source>
      {large ? ` (${CARE_VIEW.enterprise})` : null}
      {other ? ` (${CARE_VIEW.otherPlanCell(other)})` : null}
      {offer ? ` (${CARE_VIEW.offerShort})` : null}
      <Mark show={entry.reading} />
    </>
  );
}

const Dash = () => (
  <>
    <span aria-hidden="true">—</span>
    <span className="sr-only">{WORDS.notFound}</span>
  </>
);

function Field({ rows, large, viewers, offers, unmatched, otherPlans, reading, printed }: { rows: Profile[]; large: string[]; viewers: string[]; offers: string[]; unmatched: string[]; otherPlans: Record<string, string>; reading: boolean; printed: BriefData["printed"] }) {
  return (
    // No landmark here: the scrolling table below is the region with this name (RR-47: two landmarks may not share a name).
    <section className="b-field">
      <h3 id="brief-field" className="b-label">
        {WORDS.fieldTitle}
      </h3>
      <p className="b-note">{WORDS.fieldNote}</p>
      {/* On paper the two notes share the heading's row, which leaves the first page its room (RR-80); on the screen the second one stands under the table. */}
      {reading ? <p className="b-note hidden print:block">{WORDS.readingNote}</p> : null}
      <div role="region" aria-label={WORDS.fieldTitle} tabIndex={0} className="b-scroll">
        <table className="b-table stacks">
          <caption className="sr-only">{WORDS.fieldTitle}</caption>
          <thead>
            <tr>
              <th scope="col">{WORDS.columns.competitor}</th>
              <th scope="col">{WORDS.columns.audience}</th>
              <th scope="col">{WORDS.columns.entry}</th>
              <th scope="col">{WORDS.columns.freePlan}</th>
              <th scope="col">{WORDS.columns.freeTrial}</th>
              <th scope="col">{WORDS.columns.buy}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const lead = firstOnly();
              return (
                <tr key={row.domain}>
                  <th scope="row">{row.name}</th>
                  <td className="b-audience" data-label={WORDS.columns.audience}>
                    {row.audience ? (
                      <span className="b-one">
                        <span className="b-clip">
                          <Source id={row.audience.id} lead={lead()}>{shortAudience(row.audience.text)}</Source>
                        </span>
                        <Mark show={row.audience.kind === "reading"} />
                      </span>
                    ) : (
                      <Dash />
                    )}
                  </td>
                  <td data-label={WORDS.columns.entry}>{entryCell(row, lead(), large.includes(row.name), offers.includes(row.name), unmatched.includes(row.name), otherPlans[row.name], printed.find((p) => p.name === row.name)?.price)}</td>
                  <td data-label={WORDS.columns.freePlan}>{row.freePlan ? <Source id={row.freePlan} lead={lead()}>{viewers.includes(row.name) ? CARE_VIEW.viewers : WORDS.yes}</Source> : <Dash />}</td>
                  <td data-label={WORDS.columns.freeTrial}>{row.freeTrial ? <Source id={row.freeTrial} lead={lead()}>{WORDS.yes}</Source> : <Dash />}</td>
                  <td data-label={WORDS.columns.buy}>
                    {row.buy ? (
                      <>
                        <span className={`b-way b-way-${row.buy.way}`}>
                          <Source id={row.buy.claimId} lead={lead()}>{WORDS.ways[row.buy.way]}</Source>
                        </span>
                        <Mark show={row.buy.reading} />
                      </>
                    ) : (
                      <Dash />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const SCALE = { 1: "b-lane-1", [-1]: "b-lane-m1", 2: "b-lane-2", [-2]: "b-lane-m2" } as const;

const Names = ({ names, claimIds }: { names: string[]; claimIds: string[] }) => (
  <>
    {names.map((name, i) => (
      <span key={name}>
        {i > 0 ? ", " : ""}
        <Source id={claimIds[i]} lead={i === 0}>{name}</Source>
      </span>
    ))}
  </>
);

function PriceLadder({ ladder, unmatched, printed }: { ladder: Ladder; unmatched: string[]; printed: BriefData["printed"] }) {
  const { currency } = ladder;
  // A company whose page showed sums is not among those no price was found for (RR-78). Where the sums say a price, it stands under a heading of its own (RR-84).
  const sumsOnly = ladder.onRequest.filter((name) => unmatched.includes(name) && !printed.some((p) => p.name === name));
  const none = ladder.onRequest.filter((name) => !unmatched.includes(name));
  return (
    <section aria-labelledby="brief-ladder" className="b-panel">
      <h3 id="brief-ladder" className="b-label">
        {WORDS.ladderTitle}
      </h3>
      <p className="b-note">{ladder.note ?? WORDS.ladderNote}</p>
      {currency && ladder.points.length > 0 ? (
        <>
          {/* A picture on a wide screen and in print, and the same prices as a plain list on a narrow screen: one of the two is shown, and read out. */}
          <ul className="b-ladder" aria-label={WORDS.ladderLabel}>
            {ladder.points.length > 1 ? <li className="b-line" aria-hidden="true" /> : null}
            {ladder.gap ? <li className="b-gap" aria-hidden="true" style={{ left: `${ladder.gap.from}%`, width: `${ladder.gap.to - ladder.gap.from}%` }} /> : null}
            {ladder.points.map((point) => (
              <li key={point.value}>
                <span className="b-dot" aria-hidden="true" style={{ left: `${point.left}%` }} />
                <span className={`b-tag ${SCALE[point.lane]}`} style={{ left: `${point.label}%` }}>
                  <span>
                    <Names names={point.names} claimIds={point.claimIds} />
                  </span>
                  <b>{money(currency, point.value)}</b>
                </span>
              </li>
            ))}
          </ul>
          <ul className="b-ladder-list" aria-label={WORDS.ladderLabel}>
            {ladder.points.map((point) => (
              <li key={point.value}>
                <b>{money(currency, point.value)}</b> <Names names={point.names} claimIds={point.claimIds} />
              </li>
            ))}
          </ul>
          {ladder.gap ? <p className="b-gap-line">{WORDS.ladderGap(money(currency, ladder.gap.low), money(currency, ladder.gap.high))}</p> : null}
        </>
      ) : null}
      {printed.length > 0 ? (
        <div data-printed="">
          <h4 className="b-printed-title">{CARE_VIEW.sumsTitle}</h4>
          <ul>
            {printed.map((p) => (
              <li key={p.name} className="b-note">
                <a href={viewHref("pricing")} className="b-link">
                  {p.sentence}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {sumsOnly.length > 0 ? (
        <p className="b-note" data-sums="">
          {CARE_VIEW.sumsCell}:{" "}
          <a href={viewHref("pricing")} className="b-link">
            {sumsOnly.join(", ")}
          </a>
        </p>
      ) : null}
      {none.length > 0 ? (
        <p className="b-note">
          {WORDS.ladderOnRequest}: {none.join(", ")}
        </p>
      ) : null}
      {ladder.nothing.length > 0 ? (
        <p className="b-note">
          {WORDS.ladderNothing}: {ladder.nothing.join(", ")}
        </p>
      ) : null}
      {ladder.planNotes ? (
        <p className="b-note">
          {ladder.planNotes.join(" ")}
        </p>
      ) : null}
      {ladder.noPeriod.length > 0 ? (
        <p className="b-note">
          {WORDS.ladderNoPeriod}:{" "}
          {ladder.noPeriod.map((item, i) => (
            <span key={item.name}>
              {i > 0 ? ", " : ""}
              <Source id={item.claimId} lead={i === 0}>
                {item.name} ({item.shown})
              </Source>
            </span>
          ))}
        </p>
      ) : null}
    </section>
  );
}

const CORNER_CLASS: Record<Corner, string> = { "large-self": "b-open-tl", "large-sales": "b-open-tr", "small-self": "b-open-bl", "small-sales": "b-open-br" };

const ACROSS = [WORDS.mapSelfServe, WORDS.mapBoth, WORDS.mapSales];
const UP = [WORDS.mapLarge, null, WORDS.mapSmall];
const placeWords = (x: number, y: number) => [ACROSS[x], UP[y]].filter(Boolean).join(", ");
const PLACES = ([0, 1, 2] as const).flatMap((y) => ([0, 1, 2] as const).map((x) => ({ x, y })));
const CORNER_WORDS: Record<Corner, string> = { "large-self": placeWords(0, 0), "large-sales": placeWords(2, 0), "small-self": placeWords(0, 2), "small-sales": placeWords(2, 2) };

function MapPicture({ map }: { map: MarketMap }) {
  return (
    <section aria-labelledby="brief-map" className="b-panel">
      <h3 id="brief-map" className="b-label">
        {WORDS.mapTitle}
      </h3>
      {map.points.length === 0 ? (
        <p className="b-note">{WORDS.mapEmpty}</p>
      ) : (
        <div className="b-map-wrap">
          <p className="b-axis">{WORDS.mapLarge}</p>
          <div className="b-map">
            {map.opening ? (
              <div className={`b-open ${CORNER_CLASS[map.opening]}`}>
                <span>{WORDS.mapOpening}</span>
                <span className="sr-only">: {CORNER_WORDS[map.opening]}</span>
              </div>
            ) : null}
            {PLACES.map(({ x, y }) => {
              const here = map.points.filter((p) => p.x === x && p.y === y);
              if (here.length === 0) return null;
              return (
                <ul key={`${x}-${y}`} className="b-cell" style={{ gridColumn: x + 1, gridRow: y + 1 }} aria-label={placeWords(x, y)}>
                  {here.map((p) => (
                    <li key={p.name} className="b-chip">
                      <span className={p.hollow ? "b-pin b-pin-hollow" : "b-pin"} aria-hidden="true" />
                      {p.name}
                    </li>
                  ))}
                </ul>
              );
            })}
          </div>
          <p className="b-axis">{WORDS.mapSmall}</p>
          <p className="b-axis b-axis-x">
            <span>{WORDS.mapSelfServe}</span>
            <span>{WORDS.mapBoth}</span>
            <span>{WORDS.mapSales}</span>
          </p>
        </div>
      )}
      <p className="b-note">{WORDS.mapNote}</p>
      {map.points.some((p) => p.hollow) ? <p className="b-note">{WORDS.mapHollow}</p> : null}
      {map.unplaced.length > 0 ? <p className="b-note">{WORDS.mapUnplaced(map.unplaced.join(", "))}</p> : null}
    </section>
  );
}

export function Brief({ report }: { report: Report }) {
  const brief = buildBrief(report);
  const many = brief.rows.length >= MANY_COMPANIES;
  const moved = many ? brief.cards.filter((card) => card.id === "change") : [];
  return (
    <section aria-labelledby="h-brief" id="brief" className="b-brief">
      <div className="sheet b-sheet" data-sheet="brief-1">
        <div className="sheet-body">
          <h2 id="h-brief" className="b-eyebrow">
            {WORDS.brief}
          </h2>
          <Head report={report} brief={brief} />
          {/* On the screen these stand at the top of the report (Answer.tsx); here they are for the paper's first page. */}
          <div className="hidden print:block">
            <Matters report={report} brief={brief} id="print" />
          </div>
          <Cards cards={brief.cards} moved={many} />
          <Field rows={brief.rows} large={brief.ladder.enterprise ?? []} viewers={brief.viewers} offers={brief.offers} unmatched={brief.unmatched} otherPlans={brief.otherPlans} reading={brief.hasReading} printed={brief.printed} />
          {brief.hasReading ? <p className="b-note print:hidden">{WORDS.readingNote}</p> : null}
        </div>
        <SheetFooter idea={report.idea} page={1} />
      </div>

      <div className="sheet b-sheet" data-sheet="brief-2">
        <div className="sheet-body">
          {moved.length > 0 ? (
            <div className="hidden print:block">
              <Cards cards={moved} />
            </div>
          ) : null}
          <PriceLadder ladder={brief.ladder} unmatched={brief.unmatched} printed={brief.printed} />
          <MapPicture map={brief.map} />
        </div>
        <SheetFooter idea={report.idea} page={2} />
      </div>
    </section>
  );
}
