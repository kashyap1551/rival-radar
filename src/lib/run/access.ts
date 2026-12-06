// The owner's access code, kept in the open page only (RR-06, part D1). It is sent in a header with each request (src/lib/access/header.ts) and the server checks it every time
// (src/lib/access/check.ts). It is held in this variable: it is never written to localStorage, sessionStorage, IndexedDB, a cookie or a file, so closing the tab or reloading the
// page forgets it, and a saved report never holds it. Moving between the pages of the site (a link, not a reload) keeps it. A page asks for it again when it is needed (RR-02).
// This replaces RR-02's sessionStorage copy (answer 2 of RR-02 said "this tab"; the copy lived as long as the tab, through reloads). Browser only.

let held = "";

/** RR-01 kept the code in localStorage and RR-02 in sessionStorage. A code left in either by an older version is removed. */
function forgetOldCopies(): void {
  for (const where of ["localStorage", "sessionStorage"] as const) {
    try {
      globalThis[where]?.removeItem("rival-radar-access-code");
    } catch {
      // No access to it, or nothing to remove.
    }
  }
}

export function storedAccessCode(): string {
  forgetOldCopies();
  return held;
}

export function storeAccessCode(code: string): void {
  forgetOldCopies();
  held = code.trim();
}
