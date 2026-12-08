import type { RecheckPage } from "../report/types";

// What a page of a re-check says (RR-20, part B5): why it was not compared, that lines changed, or that none did. Apart from the comparison, so that showing a saved re-check needs
// none of the code that makes one. Pure.

export const statusOf = (page: RecheckPage): "unread" | "changed" | "same" => (page.problem !== null ? "unread" : page.lines.length + page.otherLines > 0 ? "changed" : "same");
