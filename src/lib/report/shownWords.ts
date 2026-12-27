import { CARE_VIEW, REPORT_VIEW } from "../../app/wording";
import type { Lesson } from "./types";

/** The word before a lesson's sentence, or none where the sentence already begins with it, so that "Avoid Avoid …" is not read (RR-78). The saved sentence is not changed. */
export function lessonLabel(kind: Lesson["kind"], text: string): string | null {
  if (kind === "avoid" && /^avoid\b/i.test(text)) return null;
  if (kind === "copy" && /^copy\b/i.test(text)) return null;
  return REPORT_VIEW.lessonKind[kind];
}

/** The line under an example review. The topic "other" has no name to mention, so it is said in words (RR-78). */
export const exampleText = (text: string) => text.replace(/ that mentions other\.$/, ` ${CARE_VIEW.aboutElse}`);
