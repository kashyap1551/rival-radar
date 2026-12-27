import { changeSentence } from "../brief/profile";
import { beforeAfter, changesOf, priceChangesOf, type Shown } from "../brief/screen";
import { REPORT_VIEW } from "../../app/wording";
import { leftOutAsDiscount } from "../report/assemble";
import { playerLabel } from "../report/players";
import { isPage } from "../report/sourceKinds";
import type { Report } from "../report/types";

// Every name, number and change on the home page (RR-19, part C2; RR-33), read by code from the saved samples. Nothing here is written by hand and nothing is asked or read again: what a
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

/** The piece of a report that the home page shows beside its headline (RR-33): one change, with the claim it is, where it was read, and the old and the new words. */
export type HeroPiece = {
  sample: string;
  claimId: string;
  competitor: string;
  /** The competitor's own address. */
  domain: string;
  /** The change as its sentence says it, without the dates that code added. */
  claim: string;
  /** What the report says was read ("Home page, an earlier copy"); null when it lists no such page. */
  page: string | null;
  capturedAt: string;
  before: { quote: string; capturedAt: string };
  after: { quote: string; archived: boolean };
};

/** The most characters of a side's words in the piece: it holds the words whole, so a long side makes a piece that is not a glance. */
export const PIECE_QUOTE_CHARS = 140;

/**
 * The newest change of a price, else of a competitor's headline, else of who it says it is for, in the sample that the home page pictures, whose old and new words are both short enough to
 * show whole. Null when the sample has none: the home page then shows no piece. A sample that is not saved gives none.
 */
export function heroPieceOf(saved: readonly Saved[]): HeroPiece | null {
  const sample = saved.find((s) => s.id === PICTURE_SAMPLE);
  if (!sample) return null;
  const { report } = sample;
  const fits = (s: Shown) => s.change.quote.length <= PIECE_QUOTE_CHARS && s.change.before.quote.length <= PIECE_QUOTE_CHARS;
  const all = changesOf(report).filter(fits);
  const found = all.find((s) => s.change.field === "price") ?? all.find((s) => s.change.field === "headline") ?? all.find((s) => s.change.field === "audience");
  if (!found) return null;
  const { change, page } = found;
  return {
    sample: sample.id,
    claimId: change.id,
    competitor: change.competitor,
    domain: report.competitors.find((c) => c.name === change.competitor)?.domain ?? change.competitor,
    claim: changeSentence(change),
    page,
    capturedAt: change.capturedAt,
    before: { quote: change.before.quote, capturedAt: change.before.capturedAt },
    // A new side that was read from the web archive is a copy of that day, not a page read on it (RR-73).
    after: { quote: change.quote, archived: report.sources.used.some((s) => s.readFromArchive && s.url === change.sourceUrl && s.capturedAt === change.capturedAt) },
  };
}

export type PriceCell = { sample: string; competitor: string; claimId: string; prices: { from: string; to: string }; page: string; capturedAt: string; /** The page's own words for the new price, as the verifier found them. */ quote: string };

/** The first sample with a price change whose old and new prices are both in its words. Null when none has one: the cell is then not drawn. */
export function priceCellOf(saved: readonly Saved[]): PriceCell | null {
  for (const { id, report } of saved) {
    for (const { change, page } of priceChangesOf(report)) {
      const prices = beforeAfter(change);
      if (prices) return { sample: id, competitor: change.competitor, claimId: change.id, prices, page: page ?? change.sourceUrl, capturedAt: change.capturedAt, quote: change.quote };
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
