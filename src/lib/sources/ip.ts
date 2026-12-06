import { isIP } from "node:net";

// Is an IP address one we may connect to? Only ordinary public internet addresses are. Pure.
// Everything that is loopback, private, link-local, carrier-grade NAT, multicast, broadcast, reserved or meant for documentation
// is refused, in IPv4 and in IPv6, and so is every IPv6 form that carries an IPv4 address inside it (RR-01, part C).

type Range = readonly [address: string, bits: number];

const IPV4_REFUSED: readonly Range[] = [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, which includes the cloud metadata address
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // old 6to4 relay
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, and 255.255.255.255 the broadcast address
];

/** "1.2.3.4" as a number, or null if it is not four plain numbers of 0 to 255. */
function ipv4Number(text: string): number | null {
  if (isIP(text) !== 4) return null;
  return text.split(".").reduce((sum, part) => sum * 256 + Number(part), 0);
}

const INSIDE = IPV4_REFUSED.map(([address, bits]) => ({ start: ipv4Number(address)!, size: 2 ** (32 - bits) }));

function ipv4IsPublic(value: number): boolean {
  return !INSIDE.some(({ start, size }) => value >= start && value < start + size);
}

/** The eight 16-bit groups of an IPv6 address, or null. */
function ipv6Groups(text: string): number[] | null {
  if (isIP(text) !== 6) return null;
  let rest = text;
  // A tail such as "::ffff:127.0.0.1" holds the last two groups as an IPv4 address.
  const tail = /(\d+\.\d+\.\d+\.\d+)$/.exec(rest);
  if (tail) {
    const value = ipv4Number(tail[1]);
    if (value === null) return null;
    rest = `${rest.slice(0, tail.index)}${(value >>> 16).toString(16)}:${(value & 0xffff).toString(16)}`;
  }
  const parts = rest.split("::");
  if (parts.length > 2) return null;
  const left = parts[0] ? parts[0].split(":") : [];
  const right = parts.length === 2 && parts[1] ? parts[1].split(":") : [];
  const missing = parts.length === 2 ? 8 - left.length - right.length : 0;
  if (missing < (parts.length === 2 ? 1 : 0) || (parts.length === 1 && left.length !== 8)) return null;
  const groups = [...left, ...Array<string>(missing).fill("0"), ...right].map((group) => Number.parseInt(group, 16));
  return groups.length === 8 && groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null;
}

const fromGroups = (high: number, low: number) => high * 65536 + low;

function ipv6IsPublic(g: number[]): boolean {
  const zeroTo = (end: number) => g.slice(0, end).every((x) => x === 0);
  // Forms that carry an IPv4 address: it is that address that counts.
  if (zeroTo(5) && g[5] === 0xffff) return ipv4IsPublic(fromGroups(g[6], g[7])); // ::ffff:a.b.c.d, "IPv4-mapped"
  if (zeroTo(6)) return ipv4IsPublic(fromGroups(g[6], g[7])); // ::a.b.c.d, "IPv4-compatible"; also :: and ::1
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) return ipv4IsPublic(fromGroups(g[6], g[7])); // NAT64
  if (g[0] === 0x2002) return ipv4IsPublic(fromGroups(g[1], g[2])); // 6to4

  // Everything else must be in 2000::/3, where public addresses are handed out. That alone excludes fc00::/7, fe80::/10, ff00::/8 and the rest.
  if ((g[0] & 0xe000) !== 0x2000) return false;
  if (g[0] === 0x2001 && (g[1] & 0xfe00) === 0) return false; // 2001::/23: protocol assignments, Teredo, benchmarking and more
  if (g[0] === 0x2001 && g[1] === 0x0db8) return false; // documentation
  if (g[0] === 0x3fff && (g[1] & 0xf000) === 0) return false; // documentation
  return true;
}

export function isPublicIp(address: string): boolean {
  const text = address.trim().replace(/^\[|\]$/g, "");
  if (text.includes("%")) return false; // an interface name ("fe80::1%eth0") means the local network
  const version = isIP(text);
  if (version === 4) return ipv4IsPublic(ipv4Number(text)!);
  if (version === 6) {
    const groups = ipv6Groups(text);
    return groups !== null && ipv6IsPublic(groups);
  }
  return false; // not an IP address at all: never trusted
}
