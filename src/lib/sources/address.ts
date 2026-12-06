// Which addresses we are willing to read. Domains are proposed by an AI or typed by a user, so only ordinary public web
// addresses are allowed: no IP addresses, no names of the local network, no passwords, no unusual ports.
// This checks the NAME only. Where the name points is checked by src/lib/sources/resolve.ts, before a request and again while connecting.

const PRIVATE_ENDINGS = ["localhost", "local", "internal", "lan", "home", "arpa", "invalid", "onion"];

export function isPublicHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host.includes(":") || host.startsWith("[") || /^\d+(\.\d+){3}$/.test(host)) return false;
  const labels = host.split(".");
  // A label is 1 to 63 letters, digits, "_" or "-", and does not start or end with "-".
  if (labels.length < 2 || !labels.every((label) => /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/.test(label))) return false;
  const ending = labels[labels.length - 1];
  return !PRIVATE_ENDINGS.includes(ending) && /^([a-z]{2,}|xn--[a-z0-9-]+)$/.test(ending);
}

/** The address as a URL if we may read it, else null. Only http or https, only the ports 80 and 443, no password. */
export function checkAddress(address: string): URL | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  if (url.port !== "" && url.port !== "80" && url.port !== "443") return null; // the default port of a scheme reads as ""
  return isPublicHostname(url.hostname) ? url : null;
}

/**
 * A typed or proposed domain, made plain: "https://www.Example.com:8080/pricing" → "example.com" (lower case, no scheme, path, port or
 * leading "www."; a non-English name in its ASCII form, "punycode"). Null for anything that is not an ordinary public domain name:
 * an IP address in any spelling, a name with one label, "localhost", ".local", ".internal", ".localhost", a password. Names only: where a
 * name points is checked later (src/lib/sources/resolve.ts).
 */
export function normalizeDomain(input: string): string | null {
  const typed = input.trim().toLowerCase();
  if (!typed || /\s/.test(typed)) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(typed) ? typed : `https://${typed}`);
  } catch {
    return null;
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) return null;
  return isPublicHostname(url.hostname) ? siteKey(url.hostname) : null;
}

export const siteKey = (hostname: string) => hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");

/** Is this host the domain itself or one of its subdomains? */
export function isOnDomain(hostname: string, domain: string): boolean {
  const host = siteKey(hostname);
  const base = siteKey(domain);
  return host === base || host.endsWith(`.${base}`);
}
