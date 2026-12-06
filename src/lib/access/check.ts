import { createHash, timingSafeEqual } from "node:crypto";
import { accessCodeProblem } from "./codeRule";

/** "none": no owner access (nobody sent a code, or no usable one is configured). "wrong": a code was sent and it is not the code. */
export type Access = "granted" | "none" | "wrong";

// Hashing first gives two values of equal length, so the comparison takes the same time whatever was sent.
const digest = (text: string) => createHash("sha256").update(text, "utf8").digest();

export function checkAccess(configured: string | undefined, sent: string | null): Access {
  const code = configured?.trim();
  // A code that is too short stops the server at start; should it get here anyway, it opens nothing.
  if (!code || accessCodeProblem(code) || !sent) return "none";
  return timingSafeEqual(digest(code), digest(sent)) ? "granted" : "wrong";
}
