import type { MatchedBy } from "../sources/appstore";
import type { Page } from "../sources/website";
import type { ModelId } from "../ai/models";
import type { ChangeField, Evidence, FactField, LessonKind, ProposalsAnswer, Sentiment, Topic, VoiceSource } from "../report/types";

// What the Day 0 test saves after each step (day0/raw/<market>/state.json, gitignored).

export type Market = {
  id: "us" | "in";
  name: string;
  country: "US" | "IN";
  countryName: string;
  idea: string;
  /** Pass bar 4: topic counts for at least this many competitors. */
  voiceBar: number;
};

export type Note = { what: string; reason: string };

export type Proposal = ProposalsAnswer["competitors"][number];

export type DomainCheck = { answers: boolean; reason: string; home: Page | null };

/** `lang`: what the page says its language is; left out in results saved before RR-01. */
export type SavedPage = { url: string; capturedAt: string; headline: string; text: string; fromArchive: boolean; lang?: string };

export type Pages = { home: SavedPage | null; pricing: SavedPage | null; pricingAddress: string | null; notes: Note[] };

export type DraftFact = Evidence & { field: FactField; text: string; value?: string; plan?: string; price?: string };

export type Snapshots = { copies: SavedPage[]; notes: Note[] };

export type DraftChange = Evidence & { field: ChangeField; text: string; before: Evidence };

export type PairResult = { from: string; to: string; unchanged: boolean; changes: DraftChange[]; setAside: { text: string; reason: string }[] };

/** A review or a comment, with anything that could name a person taken out. For a review the text is "title\nbody". */
export type SavedText = { id: string; url: string; text: string; body: string; rating: number | null; date: string };

export type ReviewsRead = { app: { id: number; name: string; seller: string; matchedBy: MatchedBy } | null; texts: SavedText[]; notes: Note[] };

export type CommentsRead = { texts: SavedText[]; notes: Note[] };

export type Tag = { textId: string; topics: Topic[]; sentiment: Sentiment; about: boolean };

export type DraftLesson = { kind: LessonKind; text: string; claimIds: string[] };

export type LessonSet = { evidenceKey: string; lessons: DraftLesson[]; rejected: { text: string; reasons: string[] }[]; rewritten: boolean };

export type SetName = "A" | "B";

/** Which model wrote which set. Stays in day0/raw/, so that the owner rates the sets blind. */
export type Blind = Record<SetName, ModelId>;

export type MarketState = { version: 1; market: string; asOf: string; activeMs: number; steps: Record<string, unknown> };

export type Source = VoiceSource;
