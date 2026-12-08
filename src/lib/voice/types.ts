import type { SavedText, Tag } from "../day0/types";
import type { Country, VoiceCounts, VoiceSource } from "../report/types";
import type { MatchedBy } from "../sources/appstore";

// What the "Read reviews and comments" step and the "Tag reviews and comments" step find, for one competitor (RR-04, part D).

/** One review or comment as read: anything that could name a person is taken out (src/lib/day0/redact.ts), and the server has signed it. */
/** `offTopic`: a comment that code found is not about the product (RR-14): counted as read, never tagged. */
export type VoiceText = SavedText & { source: VoiceSource; country: Country | null; signature: string; offTopic?: true };

/** An App Store app whose reviews were read. The report names it, so that a reader can see which product the reviews are about. */
export type AppUsed = { country: Country; id: number; name: string; seller: string; matchedBy: MatchedBy; reviewsUrl: string; read: number };

/** A country where no app was used, and why. `considered`: the apps the search found and passed over, as "name (seller)". */
export type NoApp = { country: Country; reason: string; considered?: string[] };

export type VoiceRead = {
  competitor: string;
  domain: string;
  apps: AppUsed[];
  noApp: NoApp[];
  /** Reviews first (newest first), then comments (newest first). */
  texts: VoiceText[];
  notes: string[];
};

/** What the tags step has done for one competitor. `done` once every batch has been tried. */
export type VoiceTagged = {
  competitor: string;
  domain: string;
  tags: Tag[];
  /** The groups of texts tried, and the ones that gave no usable answer, each by the id of its first text. */
  batches: { tried: string[]; failed: string[] };
  done: boolean;
  /** Counted by code from `tags`, once `done`. One for each source that had texts. */
  counts: VoiceCounts[];
  notes: string[];
};

export const NO_APP_TEXT = "no app that is clearly theirs was found";
