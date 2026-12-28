import { featureLabel } from "@/lib/brief/featureLabel";
import { money } from "@/lib/brief/money";
import { enterpriseOnly } from "@/lib/brief/care";
import { printedPrices } from "@/lib/brief/printed";
import { unmatchedSums } from "@/lib/brief/sums";
import { profilesOf, shortAudience } from "@/lib/brief/profile";
import { PAGE_NAME } from "@/lib/facts/types";
import { gridOf, pagesAnchor, positioningOf, type Cell, type CellState, type FeatureGrid, type Group, type Point, type Positioning } from "@/lib/map/map";
import type { Report } from "@/lib/report/types";
import { card, pill } from "../../styles";
import { BRIEF_VIEW, CARE_VIEW, MAP_VIEW as WORDS, REPORT_VIEW } from "../../wording";
import { claimAnchor } from "./Brief";
import { Source } from "./PrintShort";

// The market map (RR-41): the positioning chart, the feature grid and the pages that were read. What stands where is worked out in src/lib/map; this file only draws it. The look is
// in globals.css under "The market map". A claim's link opens its proof beside the report, as everywhere else; "not found" leads to the pages read, further down.

const GROUP_NAME: Record<Group, string> = { small: BRIEF_VIEW.mapSmall, middle: WORDS.middle, large: BRIEF_VIEW.mapLarge, unknown: WORDS.unknownAudience };

const quoteOf = (claimId: string) => `#${claimAnchor(claimId)}`;
const pagesOf = (domain: string) => `#${pagesAnchor(domain)}`;

function priceWords(price: Point["price"]): string {
  if (price.kind === "unknown") return WORDS.priceUnknown;
  const amount = money(price.currency, price.amount);
  if (price.kind === "no_period") return BRIEF_VIEW.noPeriod(amount);
  const yearly = BRIEF_VIEW.aYear(amount, price.perSeat);
  return price.kind === "other_currency" ? WORDS.otherCurrency(yearly) : yearly;
}

/** One competitor: its name, the two facts in words that lead to their quotes, and the line with its dot. The dot says nothing that the words do not, so it is left out of what is read aloud. */
function PointRow({ point, large, unmatched, printed }: { point: Point; large: boolean; unmatched: boolean; printed: string | undefined }) {
  const { price, audience } = point;
  const priceHref = price.kind === "unknown" ? pagesOf(point.domain) : quoteOf(price.claimId);
  const dot = (hollow: boolean, left?: number) => (
    <a href={priceHref} tabIndex={-1} aria-hidden="true" className={hollow ? "map-dot map-dot-hollow" : "map-dot"} style={left === undefined ? undefined : { left: `${left}%` }} />
  );
  return (
    <li className="map-point" data-point={point.domain} data-price={price.kind}>
      <p className="font-medium wrap-anywhere">{point.name}</p>
      <dl className="map-facts">
        <div>
          <dt>{BRIEF_VIEW.card.entry}</dt>
          <dd>
            <a href={priceHref} className="map-link">
              {price.kind === "unknown" && printed ? printed : priceWords(price)}
              {price.kind === "unknown" && unmatched && !printed ? `. ${CARE_VIEW.sumsCell}` : null}
              {large ? ` (${CARE_VIEW.enterprise})` : null}
            </a>
            {price.kind !== "unknown" && price.reading ? <span className={pill}>{REPORT_VIEW.reading}</span> : null}
          </dd>
        </div>
        <div>
          <dt>{BRIEF_VIEW.card.audience}</dt>
          <dd>
            <a href={audience ? quoteOf(audience.id) : pagesOf(point.domain)} className="map-link">
              {audience ? shortAudience(audience.text) : BRIEF_VIEW.notFound}
            </a>
            {audience?.kind === "reading" ? <span className={pill}>{REPORT_VIEW.reading}</span> : null}
          </dd>
        </div>
      </dl>
      <div className="map-track">
        <div className="map-scale">{price.kind === "placed" ? dot(false, price.left) : null}</div>
        <div className="map-off">{price.kind === "placed" ? null : dot(true)}</div>
      </div>
    </li>
  );
}

function Chart({ chart, large, unmatched, printed }: { chart: Positioning; large: string[]; unmatched: string[]; printed: ReadonlyMap<string, string> }) {
  const { currency, low, high } = chart;
  return (
    <section aria-labelledby="h-map-position" data-claim-list className="mt-4">
      <h3 id="h-map-position" className="font-medium">
        {WORDS.positionTitle}
      </h3>
      <p className="mt-1 text-sm text-muted">{currency ? BRIEF_VIEW.ladderNote : WORDS.noScale}</p>
      <p className="mt-1 text-sm text-muted">{WORDS.groupNote}</p>
      <div className={`${card} mt-3`}>
        <div className="map-track map-axis">
          <p className="map-ends">
            {currency && low !== null && high !== null ? (
              <>
                <span>{money(currency, low)}</span>
                {high > low ? <span>{money(currency, high)}</span> : null}
              </>
            ) : null}
          </p>
          <p className="map-off-name">{WORDS.offScale}</p>
        </div>
        {chart.groups.map(({ group, points }) => (
          <div key={group} className="map-group" data-group={group}>
            <h4 className="text-sm font-semibold">{GROUP_NAME[group]}</h4>
            {points.length === 0 ? (
              <p className="mt-1 text-sm text-muted">{WORDS.groupEmpty}</p>
            ) : (
              <ul>
                {points.map((point) => (
                  <PointRow key={point.domain} point={point} large={large.includes(point.name)} unmatched={unmatched.includes(point.name)} printed={printed.get(point.name)} />
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

const STATE_WORDS: Record<CellState, string> = { found: WORDS.found, not_found: WORDS.notFound, no_list: WORDS.noList, not_read: WORDS.notRead };

/** The mark of a state, drawn by the style sheet: filled, half filled (a reading), a ring, or a dash (nothing to compare). */
const markOf = (cell: Pick<Cell, "state" | "claim">) => (cell.state === "found" ? (cell.claim?.kind === "reading" ? "map-mark map-mark-reading" : "map-mark map-mark-found") : cell.state === "not_found" ? "map-mark map-mark-not" : "map-mark map-mark-none");

function Legend({ grid }: { grid: FeatureGrid }) {
  const cells = grid.rows.flatMap((row) => row.cells);
  const shown = [
    { mark: "map-mark map-mark-found", words: WORDS.found, on: true },
    { mark: "map-mark map-mark-reading", words: BRIEF_VIEW.readingNote, on: cells.some((c) => c.claim?.kind === "reading") },
    { mark: "map-mark map-mark-not", words: WORDS.notFound, on: true },
    { mark: "map-mark map-mark-none", words: WORDS.noList, on: cells.some((c) => c.state === "no_list") },
    { mark: "map-mark map-mark-none", words: WORDS.notRead, on: cells.some((c) => c.state === "not_read") },
  ].filter((entry) => entry.on);
  return (
    <ul className="map-legend">
      {shown.map((entry) => (
        <li key={entry.words}>
          <span className={entry.mark} aria-hidden="true" />
          {entry.words}
        </li>
      ))}
    </ul>
  );
}

function Grid({ report, grid }: { report: Report; grid: FeatureGrid }) {
  return (
    <section data-claim-list className="mt-8">
      <h3 className="font-medium">
        {WORDS.gridTitle}
      </h3>
      {grid.rows.length === 0 ? (
        <p className="mt-1 text-sm">{report.offerRead ? REPORT_VIEW.offerNone : REPORT_VIEW.notYet}</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">{WORDS.gridNote}</p>
          <p className="mt-1 text-sm text-muted">{WORDS.absent}</p>
          <Legend grid={grid} />
          <div role="region" aria-label={WORDS.gridTitle} tabIndex={0} className={`${card} map-grid relative mt-3 overflow-x-auto !px-0 !py-2`}>
            <table className="ui-table">
              <caption className="sr-only">{WORDS.gridTitle}</caption>
              <thead>
                <tr>
                  <th scope="col">{REPORT_VIEW.offerFeature}</th>
                  {grid.columns.map((column) => (
                    <th key={column.domain} scope="col">
                      <span>{column.name}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.rows.map((row) => (
                  <tr key={row.name}>
                    <th scope="row">{featureLabel(row.name)}</th>
                    {row.cells.map((cell) => (
                      <td key={cell.domain} data-cell={cell.state}>
                        <a href={cell.claim ? quoteOf(cell.claim.id) : pagesOf(cell.domain)} className="map-cell" aria-label={`${STATE_WORDS[cell.state]}${cell.claim?.kind === "reading" ? ` (${REPORT_VIEW.reading})` : ""}: ${cell.competitor}, ${featureLabel(row.name)}`}>
                          <span className={markOf(cell)} aria-hidden="true" />
                        </a>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

/** What "not found" rests on: the pages that were read for each competitor, and what could not be read. */
function PagesRead({ grid }: { grid: FeatureGrid }) {
  return (
    <section aria-labelledby="h-map-pages" className="mt-8">
      <h3 id="h-map-pages" className="font-medium">
        {WORDS.pagesTitle}
      </h3>
      <ul className="mt-3 space-y-3">
        {grid.columns.map((column) => (
          <li key={column.domain} id={pagesAnchor(column.domain)} tabIndex={-1} className={`${card} map-pages`}>
            <h4 className="font-medium">{column.name}</h4>
            {column.pages.length === 0 ? <p className="mt-1 text-sm">{WORDS.notRead}</p> : null}
            <ul className="mt-2 space-y-2 text-sm">
              {column.pages.map((page) => (
                <li key={page.url}>
                  <p className="font-medium">{featureLabel(PAGE_NAME[page.kind])}</p>
                  <Source url={page.url} capturedAt={page.capturedAt} fromArchive={page.fromArchive} />
                </li>
              ))}
            </ul>
            {column.problems.length > 0 ? (
              <ul className="mt-2 space-y-1 text-sm text-muted">
                {column.problems.map((reason, i) => (
                  <li key={i} className="wrap-anywhere">
                    {reason}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MarketMap({ report }: { report: Report }) {
  const grid = gridOf(report);
  return (
    <section id="section-map" aria-labelledby="h-map" className="mt-6">
      <h2 id="h-map" className="text-xl font-semibold">
        {WORDS.title}
      </h2>
      <Chart chart={positioningOf(report)} large={enterpriseOnly(report, profilesOf(report))} unmatched={unmatchedSums(report).map((s) => s.name)} printed={new Map(printedPrices(report).map((p) => [p.name, p.price]))} />
      <Grid report={report} grid={grid} />
      <PagesRead grid={grid} />
    </section>
  );
}
