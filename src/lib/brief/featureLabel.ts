// A feature's name as a visitor reads it (RR-35). The stored name is kept as it was read, usually in lower case ("crm integration"); this is the one function that says how it is shown:
// sentence case, with the short names of things in capitals ("CRM integration"). A name that already has a capital in it ("Zoom integration", "iOS app") only has its first letter raised.

/** Words that are always written in capitals. Few on purpose: a word that is not here is left in lower case. */
const ACRONYMS = new Set(["crm", "api", "apis", "sso", "ai", "sdk", "sla", "seo", "pdf", "csv", "ui", "ux", "gdpr", "hipaa", "ssl", "sms", "vpn", "erp", "kpi", "roi", "ocr", "url", "faq", "saml", "scim", "mfa", "rbac", "gst", "vat", "pos"]);

/** Short names that say which thing a feature is about. "AI" is left out: nearly every page of today says it. */
const TELLING = ["crm", "api", "sso", "pdf", "csv", "sms", "ocr", "erp"];

/** True when a text names the thing a feature is about, so that a company that says it is not shown as if it never did (RR-75). */
export function namesIt(text: string, feature: string): boolean {
  return TELLING.some((word) => new RegExp(`\\b${word}s?\\b`, "i").test(feature) && new RegExp(`\\b${word}s?\\b`, "i").test(text));
}

export function featureLabel(name: string): string {
  const text = name.trim();
  if (text === "") return text;
  const shown = /\p{Lu}/u.test(text) ? text : text.split(/(\s+)/).map((word) => (ACRONYMS.has(word.toLowerCase()) ? word.toUpperCase() : word)).join("");
  return shown.charAt(0).toLocaleUpperCase() + shown.slice(1);
}
