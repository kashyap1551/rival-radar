// The owner's access code, kept in this tab only (sessionStorage), so that it need not be typed again while the tab is open and is gone when
// it is closed (RR-02, answer 2). The server checks it on every request (src/lib/access/check.ts). Browser only. Wrapped in try/catch
// because a browser may refuse storage.

const KEY = "rival-radar-access-code";

/** RR-01 kept the code in localStorage, which outlives the tab. A code left there by an older version is removed. */
function forgetOldCopy(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to remove, or no access to it.
  }
}

export function storedAccessCode(): string {
  forgetOldCopy();
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function storeAccessCode(code: string): void {
  forgetOldCopy();
  try {
    if (code.trim()) sessionStorage.setItem(KEY, code.trim());
    else sessionStorage.removeItem(KEY);
  } catch {
    // Not kept: the code is asked for again.
  }
}
