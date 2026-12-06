// What the owner's access code must look like. Guesses at the code are not limited, so its length is the protection.
// No imports: the server-start check (src/instrumentation.ts) uses this too.

export const MIN_ACCESS_CODE_LENGTH = 24;

/** What is wrong with the configured code, or null. The sentence names the variable and never holds the value. */
export function accessCodeProblem(configured: string | undefined): string | null {
  const code = configured?.trim();
  if (!code || code.length >= MIN_ACCESS_CODE_LENGTH) return null;
  return `ACCESS_CODE is too short: it needs at least ${MIN_ACCESS_CODE_LENGTH} characters. Use a long random code, or leave it unset.`;
}
