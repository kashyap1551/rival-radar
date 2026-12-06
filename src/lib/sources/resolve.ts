import { lookup as dnsLookup } from "node:dns/promises";
import { isIP, type LookupFunction } from "node:net";
import { isPublicIp } from "./ip";

// Where does a name point? A domain is only read if EVERY address it resolves to is a public one. The same rule runs twice:
// once before a request, to give a clear reason, and again inside the connection's own address lookup, so that the address
// that was checked is the address that is used (a name can change its answer between two lookups).

/** The addresses a name points to. Handed in, so that tests use no network. */
export type Resolver = (hostname: string) => Promise<string[]>;

export const realResolver: Resolver = async (hostname) => (await dnsLookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address);

export class UnsafeAddressError extends Error {
  constructor(readonly hostname: string) {
    super(`${hostname} is not an ordinary public web address.`);
    this.name = "UnsafeAddressError";
  }
}

export type Resolved = { ok: true; addresses: string[] } | { ok: false; reason: "unsafe_address" | "network" };

/** The addresses of a name, if all of them are public. A name that does not resolve is "network"; one that points anywhere else is "unsafe_address". */
export async function resolvePublic(resolver: Resolver, hostname: string): Promise<Resolved> {
  let addresses: string[];
  try {
    addresses = await resolver(hostname);
  } catch {
    return { ok: false, reason: "network" };
  }
  if (addresses.length === 0) return { ok: false, reason: "network" };
  return addresses.every(isPublicIp) ? { ok: true, addresses } : { ok: false, reason: "unsafe_address" };
}

/**
 * The `lookup` of a connection (https://nodejs.org/api/net.html#socketconnectoptions-connectlistener). Node calls it with
 * `all: true` when it tries several addresses and without it otherwise: both forms are answered.
 */
export function guardedLookup(resolver: Resolver): LookupFunction {
  return (hostname, options, callback) => {
    const wantsAll = Boolean(options.all);
    const family = options.family === 4 || options.family === 6 ? options.family : 0;
    void resolvePublic(resolver, hostname).then((result) => {
      if (!result.ok) {
        const error = result.reason === "unsafe_address" ? new UnsafeAddressError(hostname) : Object.assign(new Error(`Could not find ${hostname}.`), { code: "ENOTFOUND" });
        return callback(error, wantsAll ? [] : "", 0);
      }
      const entries = result.addresses.map((address) => ({ address, family: isIP(address) })).filter((entry) => family === 0 || entry.family === family);
      if (entries.length === 0) return callback(Object.assign(new Error(`Could not find ${hostname}.`), { code: "ENOTFOUND" }), wantsAll ? [] : "", 0);
      return wantsAll ? callback(null, entries) : callback(null, entries[0].address, entries[0].family);
    });
  };
}
