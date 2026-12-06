// Which language a page says it is in, and how to say so in a report. Pure.

const NOT_A_LANGUAGE = new Set(["und", "mul", "zxx", "x"]);

/** The main part of an HTML `lang` value, in lower case: "de-DE" → "de". Empty when there is none, or it is not a language. */
export function languageOf(htmlLang: string | undefined): string {
  const main = (htmlLang ?? "").trim().toLowerCase().split(/[-_]/)[0];
  return /^[a-z]{2,3}$/.test(main) && !NOT_A_LANGUAGE.has(main) ? main : "";
}

/** "de" → "German". A code the platform does not know is shown as it is. */
export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language", fallback: "none" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** "home page served in German", or null when the page is in English or does not say. */
export function servedInNote(what: string, code: string | undefined): string | null {
  const main = languageOf(code);
  return main && main !== "en" ? `${what} page served in ${languageName(main)}` : null;
}
