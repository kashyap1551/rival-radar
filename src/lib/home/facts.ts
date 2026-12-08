import { beforeAfter, changesOf, priceChangesOf } from "../brief/screen";
import { REPORT_VIEW } from "../../app/wording";
import { leftOutAsDiscount } from "../report/assemble";
import { playerLabel } from "../report/players";
import { isPage } from "../report/sourceKinds";
import type { Report } from "../report/types";

// Every name, number and change on the home page (RR-19, part C2), read by code from the saved samples. Nothing here is written by hand and nothing is asked or read again: what a
// sample does not hold is not shown. Pure.

export type Saved = { id: string; report: Report };

/** The sample whose brief the home page shows, as a picture (scripts/heroPicture.ts) and with its counts above it. */
export const PICTURE_SAMPLE = "us-meeting-notes";

/** The price changes of one competitor that a report says it left out because their words show a discount or an offer, found by the report's own sentence for it. */
export type OfferLeftOut = { competitor: string; count: number; what: string; reason: string };

export function offersLeftOut(report: Report): OfferLeftOut[] {
  return report.sources.couldNotRead.flatMap(({ what, reason }) => {
    const competitor = /^Price changes of (.+)$/.exec(what)?.[1];
    const count = Number(/^\d+/.exec(reason)?.[0] ?? 0);
    return competitor && count > 0 && reason === leftOutAsDiscount(count) ? [{ competitor, count, what, reason }] : [];
  });
}

/** How a competitor describes itself: its main promise and who it says it is for. */
const describes = (report: Report) => changesOf(report).filter((s) => s.change.field === "headline" || s.change.field === "audience");

export type Blip = { sample: string; competitor: string } & (
  | { kind: "price"; claimId: string; prices: { from: string; to: string } | null }
  | { kind: "offer" }
  | { kind: "headline" | "audience"; claimId: string }
);

/** At most one blip a sample: its newest price change, else an offer it left out, else its newest change in how a competitor describes itself. A sample with none of these has no blip. */
export function blipOf({ id, report }: Saved): Blip | null {
  const price = priceChangesOf(report)[0]?.change;
  if (price) return { sample: id, competitor: price.competitor, kind: "price", claimId: price.id, prices: beforeAfter(price) };
  const offer = offersLeftOut(report)[0];
  if (offer) return { sample: id, competitor: offer.competitor, kind: "offer" };
  const change = describes(report)[0]?.change;
  return change ? { sample: id, competitor: change.competitor, kind: change.field as "headline" | "audience", claimId: change.id } : null;
}

export const blipsOf = (saved: readonly Saved[]): Blip[] => saved.flatMap((s) => blipOf(s) ?? []);

export type PriceCell = { sample: string; competitor: string; claimId: string; prices: { from: string; to: string }; page: string; capturedAt: string };

/** The first sample with a price change whose old and new prices are both in its words. Null when none has one: the cell is then not drawn. */
export function priceCellOf(saved: readonly Saved[]): PriceCell | null {
  for (const { id, report } of saved) {
    for (const { change, page } of priceChangesOf(report)) {
      const prices = beforeAfter(change);
      if (prices) return { sample: id, competitor: change.competitor, claimId: change.id, prices, page: page ?? change.sourceUrl, capturedAt: change.capturedAt };
    }
  }
  return null;
}

export function offerCellOf(saved: readonly Saved[]): (OfferLeftOut & { sample: string }) | null {
  for (const { id, report } of saved) {
    const offer = offersLeftOut(report)[0];
    if (offer) return { sample: id, ...offer };
  }
  return null;
}

export type LabelCell = { sample: string; competitor: string; label: string };

/** A player's label that says what it rests on, as the report shows it: a leader's first, else a challenger's. */
export function labelCellOf(saved: readonly Saved[]): LabelCell | null {
  for (const start of [REPORT_VIEW.leaderOn(""), REPORT_VIEW.challengerOn("")]) {
    for (const { id, report } of saved) {
      for (const player of report.market.players) {
        const label = playerLabel(report, player);
        if (label.startsWith(start)) return { sample: id, competitor: player.competitor, label };
      }
    }
  }
  return null;
}

/** The counts of the status bar above the picture of a sample's brief. */
export const briefCountsOf = (report: Report) => ({ competitors: report.competitors.length, pages: report.sources.used.filter((s) => isPage(s.what)).length });
