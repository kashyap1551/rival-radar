// The owner's access code, kept on this device so that it need not be typed again. The server checks it on every request
// (src/lib/access/check.ts). Browser only. Wrapped in try/catch because a browser may refuse storage.

const KEY = "rival-radar-access-code";

export function storedAccessCode(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function storeAccessCode(code: string): void {
  try {
    if (code.trim()) localStorage.setItem(KEY, code.trim());
    else localStorage.removeItem(KEY);
  } catch {
    // Not kept: the code is asked for again next time.
  }
}
