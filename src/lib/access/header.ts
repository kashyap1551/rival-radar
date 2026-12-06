// The header the owner's access code travels in. Safe to load in the browser; the check itself is on the server (check.ts).

export const ACCESS_HEADER = "x-rival-radar-access-code";

export function accessHeaders(code: string): Record<string, string> {
  const typed = code.trim();
  if (!typed) return {};
  // A header holds plain characters only. Anything else is sent encoded: the server then answers "wrong code" instead of the browser failing.
  return { [ACCESS_HEADER]: /^[\x20-\x7e]*$/.test(typed) ? typed : encodeURIComponent(typed) };
}
