// Where an address of a report points (RR-24, part B): which view is shown, which claim's proof is open beside it, and what to go to inside the view. Pure.
//
// `?view=pricing` names a view. `#claim-c001` opens that claim's proof over whichever view is shown. The addresses of the one long page that came before (`#section-pricing`,
// `#battlecards`, `#lesson-…`) still work and name the view that holds their part.

/** The eight numbered sections, each a view of its own. */
export const SECTION_VIEWS = ["market", "positioning", "pricing", "offer", "selling", "voice", "lessons", "sources"] as const;
// "before" (RR-81) is a view of its own that the list of the report's parts does not name: "What to do next" leads to it, and it leads back.
export const VIEWS = ["brief", "before", "battlecards", "changes", "map", ...SECTION_VIEWS] as const;

export type SectionView = (typeof SECTION_VIEWS)[number];
export type View = (typeof VIEWS)[number];

export type Place = { view: View; claim: string | null; target: string | null };

export const viewHref = (view: View) => `?view=${view}`;

/** The parts of the old long page, by their anchors. */
const PARTS: Record<string, View> = { brief: "brief", summary: "brief", recheck: "brief", battlecards: "battlecards", changes: "changes", prices: "changes" };

const asView = (name: string | null | undefined): View | null => VIEWS.find((v) => v === name) ?? null;

/** The view that an anchor of the old long page was in, or null when the anchor names no part (a claim's does not: its proof opens over the view). */
export function viewOfAnchor(anchor: string): View | null {
  if (anchor.startsWith("section-")) return asView(anchor.slice("section-".length));
  if (anchor.startsWith("lesson-")) return "lessons";
  return Object.hasOwn(PARTS, anchor) ? PARTS[anchor] : null;
}

/** `address` is the part after the path: "?view=pricing#claim-c001". A report without changes has no view of them, and a free brief has no market map (RR-41). */
export function placeOf(address: string, hasChanges: boolean, hasMap = true): Place {
  const [query, ...rest] = address.split("#");
  const anchor = rest.join("#");
  const named = viewOfAnchor(anchor) ?? asView(new URLSearchParams(query).get("view")) ?? "brief";
  return {
    view: (named === "changes" && !hasChanges) || (named === "map" && !hasMap) ? "brief" : named,
    claim: anchor.startsWith("claim-") ? anchor.slice("claim-".length) || null : null,
    target: anchor.startsWith("lesson-") || anchor === "recheck" ? anchor : null,
  };
}
