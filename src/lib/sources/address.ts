// Which addresses we are willing to read. Domains are proposed by an AI or typed by a user, so only ordinary public web
// addresses are allowed: no IP addresses, no names of the local network, no passwords, no unusual ports.
// This checks the NAME only. It does not look up where the name points (see the RR-00 report, questions).

const PRIVATE_ENDINGS = ["localhost", "local", "internal", "lan", "home", "arpa", "invalid", "onion"];

export function isPublicHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host.includes(":") || host.startsWith("[") || /^\d+(\.\d+){3}$/.test(host)) return false;
  const labels = host.split(".");
  if (labels.length < 2 || !labels.every((label) => /^[a-z0-9_-]{1,63}$/.test(label))) return false;
  const ending = labels[labels.length - 1];
  return !PRIVATE_ENDINGS.includes(ending) && /^([a-z]{2,}|xn--[a-z0-9-]+)$/.test(ending);
}

/** The address as a URL if we may read it, else null. */
export function checkAddress(address: string): URL | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.port) return null;
  return isPublicHostname(url.hostname) ? url : null;
}

/** "https://www.Example.com/pricing" → "example.com". Null for anything that is not a public domain. */
export function normalizeDomain(input: string): string | null {
  const typed = input.trim().toLowerCase();
  if (!typed || /\s/.test(typed)) return null;
  const url = checkAddress(/^[a-z][a-z0-9+.-]*:\/\//.test(typed) ? typed : `https://${typed}`);
  return url ? siteKey(url.hostname) : null;
}

export const siteKey = (hostname: string) => hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");

/** Is this host the domain itself or one of its subdomains? */
export function isOnDomain(hostname: string, domain: string): boolean {
  const host = siteKey(hostname);
  const base = siteKey(domain);
  return host === base || host.endsWith(`.${base}`);
}
