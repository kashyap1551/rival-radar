import { EventEmitter } from "node:events";
import type { ClientRequest, IncomingMessage } from "node:http";
import type { LookupAddress } from "node:dns";
import { Readable } from "node:stream";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { checkAddress, normalizeDomain } from "@/lib/sources/address";
import { fetchRaw } from "@/lib/sources/http";
import { isPublicIp } from "@/lib/sources/ip";
import { guardedLookup, resolvePublic, UnsafeAddressError } from "@/lib/sources/resolve";
import { createSafeFetcher, type Transport } from "@/lib/sources/safeFetch";
import { createWebsiteReader, domainAnswers } from "@/lib/sources/website";
import { fakeClock, fakeFetch, fakeResolver, htmlResponse, redirectTo, textResponse } from "./helpers/fakeNet";

// RR-01, part C: before any domain typed by a user or proposed by the AI is fetched. The fake network and the fake name lookup stand in for the real ones.

const PUBLIC = "93.184.216.34";

describe("a typed domain, made plain", () => {
  it.each([
    [" https://www.Notewell.example.com/pricing?x=1 ", "notewell.example.com"],
    ["HTTP://Example.COM:443/a/b", "example.com"],
    ["example.com:8080/page", "example.com"],
    ["www.example.com.", "example.com"],
    ["app.example.co.uk", "app.example.co.uk"],
    ["bücher.de", "xn--bcher-kva.de"],
    ["https://BÜCHER.de/Preise", "xn--bcher-kva.de"],
  ])("%j becomes %j: lower case, no scheme, path, port or www, and the ASCII form of a non-English name", (input, expected) => {
    expect(normalizeDomain(input)).toBe(expected);
  });

  it.each([
    // nothing, or not a name
    "",
    "   ",
    "two words.com",
    "example..com",
    "-bad-.com",
    // an IP address, in any spelling
    "127.0.0.1",
    "0.0.0.0",
    "169.254.169.254",
    "http://169.254.169.254/latest/meta-data/",
    "10.1.2.3",
    "2130706433",
    "0x7f000001",
    "0x7f.1",
    "127.1",
    "017700000001",
    "http://[::1]/",
    "[::1]",
    "[::ffff:127.0.0.1]",
    "[fe80::1]",
    "[2606:4700:4700::1111]",
    // one label, or the local network
    "notewell",
    "localhost",
    "LOCALHOST",
    "app.localhost",
    "printer.local",
    "db.internal",
    "router.lan",
    // another scheme, or a password
    "ftp://example.com",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "https://user:pw@example.com",
    "user@example.com",
  ])("refuses %j", (input) => {
    expect(normalizeDomain(input)).toBeNull();
  });

  it("lets a fetched address use port 80 or 443 and no other", () => {
    expect(checkAddress("https://example.com/")?.hostname).toBe("example.com");
    expect(checkAddress("http://example.com:80/")?.hostname).toBe("example.com");
    expect(checkAddress("https://example.com:443/")?.hostname).toBe("example.com");
    expect(checkAddress("https://example.com:80/")?.hostname).toBe("example.com");
    for (const bad of ["https://example.com:8080/", "http://example.com:22/", "https://example.com:8443/", "ftp://example.com/"]) expect(checkAddress(bad)).toBeNull();
  });
});

describe("which IP addresses are public", () => {
  it.each([
    "0.0.0.0", "0.1.2.3", "10.0.0.1", "10.255.255.255", "100.64.0.1", "100.127.255.255", "127.0.0.1", "127.255.255.254", "169.254.169.254", "172.16.0.1",
    "172.31.255.255", "192.0.0.1", "192.0.2.5", "192.88.99.1", "192.168.1.1", "198.18.0.1", "198.19.255.255", "198.51.100.7", "203.0.113.9", "224.0.0.1",
    "239.255.255.255", "240.0.0.1", "255.255.255.255",
  ])("refuses the IPv4 address %s", (address) => {
    expect(isPublicIp(address)).toBe(false);
  });

  it.each(["8.8.8.8", "1.1.1.1", PUBLIC, "100.63.255.255", "100.128.0.1", "172.15.255.255", "172.32.0.1", "169.253.1.1", "169.255.0.1", "192.167.1.1", "192.169.0.1", "198.17.255.255", "198.20.0.1", "223.255.255.255", "11.0.0.1", "126.255.255.255", "128.0.0.1"])(
    "accepts the IPv4 address %s",
    (address) => {
      expect(isPublicIp(address)).toBe(true);
    },
  );

  it.each([
    "::", "::1", "fc00::1", "fd12:3456::1", "fe80::1", "febf::1", "fec0::1", "ff02::1", "ff00::", "100::1", "2001:db8::1", "2001::1", "3fff::1", "fe80::1%eth0",
    // IPv4 inside IPv6: it is the IPv4 address that counts
    "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:10.0.0.1", "::ffff:169.254.169.254", "::ffff:192.168.0.1", "::ffff:0:0", "::127.0.0.1", "[::1]",
    "64:ff9b::7f00:1", "64:ff9b::a00:1", "2002:7f00:1::1", "2002:c0a8:101::1",
  ])("refuses the IPv6 address %s", (address) => {
    expect(isPublicIp(address)).toBe(false);
  });

  it.each(["2606:4700:4700::1111", "2001:4860:4860::8888", "2a00:1450:4001::200e", "2400:cb00::1", "::ffff:8.8.8.8", "::ffff:808:808", "64:ff9b::808:808", "2002:808:808::1"])(
    "accepts the IPv6 address %s",
    (address) => {
      expect(isPublicIp(address)).toBe(true);
    },
  );

  it.each(["", "not an address", "1.2.3", "256.1.1.1", "1.2.3.4.5", "1::2::3", "example.com"])("never trusts %j", (text) => {
    expect(isPublicIp(text)).toBe(false);
  });
});

describe("where a name points", () => {
  const check = (answer: string[] | Error) => resolvePublic(async () => (answer instanceof Error ? Promise.reject(answer) : answer), "example.com");

  it("accepts a name whose addresses are all public", async () => {
    expect(await check([PUBLIC, "2606:4700:4700::1111"])).toEqual({ ok: true, addresses: [PUBLIC, "2606:4700:4700::1111"] });
  });

  it("refuses a name that points to a private address, however it is spelled", async () => {
    for (const address of ["127.0.0.1", "10.0.0.5", "169.254.169.254", "::1", "::ffff:127.0.0.1", "fd00::1", "100.64.1.1"]) {
      expect(await check([address])).toEqual({ ok: false, reason: "unsafe_address" });
    }
  });

  it("refuses a name that points to both a public and a private address", async () => {
    expect(await check([PUBLIC, "10.0.0.5"])).toEqual({ ok: false, reason: "unsafe_address" });
    expect(await check(["10.0.0.5", PUBLIC])).toEqual({ ok: false, reason: "unsafe_address" });
    expect(await check([PUBLIC, "::ffff:192.168.1.1"])).toEqual({ ok: false, reason: "unsafe_address" });
  });

  it("says 'network' for a name that does not resolve", async () => {
    expect(await check(new Error("ENOTFOUND"))).toEqual({ ok: false, reason: "network" });
    expect(await check([])).toEqual({ ok: false, reason: "network" });
  });
});

describe("the address lookup of a connection", () => {
  const lookupOf = (table: Record<string, string[]>) => guardedLookup(fakeResolver(table).resolver);
  const ask = (lookup: ReturnType<typeof guardedLookup>, host: string, options: object) =>
    new Promise<{ error: Error | null; address: string | LookupAddress[] }>((resolve) => lookup(host, options, (error, address) => resolve({ error, address })));

  it("hands out the list of addresses it checked when Node asks for all of them", async () => {
    const lookup = lookupOf({ "a.example.com": [PUBLIC, "2606:4700:4700::1111"] });
    const { error, address } = await ask(lookup, "a.example.com", { all: true });
    expect(error).toBeNull();
    expect(address).toEqual([
      { address: PUBLIC, family: 4 },
      { address: "2606:4700:4700::1111", family: 6 },
    ]);
  });

  it("hands out one address, and the family asked for, otherwise", async () => {
    const lookup = lookupOf({ "a.example.com": ["2606:4700:4700::1111", PUBLIC] });
    expect((await ask(lookup, "a.example.com", {})).address).toBe("2606:4700:4700::1111");
    expect((await ask(lookup, "a.example.com", { family: 4 })).address).toBe(PUBLIC);
  });

  it("refuses with a clear error when any address is not public, in either form", async () => {
    const lookup = lookupOf({ "mixed.example.com": [PUBLIC, "192.168.0.10"], "home.example.com": ["127.0.0.1"] });
    for (const host of ["mixed.example.com", "home.example.com"]) {
      for (const options of [{ all: true }, {}]) {
        const { error } = await ask(lookup, host, options);
        expect(error).toBeInstanceOf(UnsafeAddressError);
      }
    }
  });

  it("says 'not found' for a name that does not resolve", async () => {
    const { error } = await ask(lookupOf({}), "nowhere.example.com", { all: true });
    expect((error as NodeJS.ErrnoException).code).toBe("ENOTFOUND");
  });
});

/** A transport that behaves like Node's: it asks the request's own `lookup`, then "connects" to the address that gave. */
function fakeTransport(serve: (address: string) => { status?: number; headers?: Record<string, string>; body?: Buffer }) {
  const connected: string[] = [];
  const opened: string[] = [];
  const open: Transport["http"] = (url, options, onResponse) => {
    opened.push(url.toString());
    const request = new EventEmitter() as unknown as ClientRequest;
    request.end = (() => {
      options.lookup!(url.hostname, { all: true }, (error, addresses) => {
        if (error) return void request.emit("error", error);
        const first = (addresses as LookupAddress[])[0].address;
        connected.push(first);
        const answer = serve(first);
        const incoming = Object.assign(Readable.from([answer.body ?? Buffer.from("")]), { statusCode: answer.status ?? 200, headers: answer.headers ?? {} });
        onResponse(incoming as unknown as IncomingMessage);
      });
      return request;
    }) as ClientRequest["end"];
    return request;
  };
  return { transport: { http: open, https: open } satisfies Transport, connected, opened };
}

describe("the safe fetcher", () => {
  it("connects to the address its own lookup checked and gives back an ordinary Response", async () => {
    const net = fakeTransport(() => ({ status: 200, headers: { "content-type": "text/html", "x-test": "yes" }, body: Buffer.from("<p>hello</p>") }));
    const fetcher = createSafeFetcher({ resolver: fakeResolver({ "shop.example.com": [PUBLIC] }).resolver, transport: net.transport });
    const response = await fetcher("https://shop.example.com/pricing", { headers: { "User-Agent": "test" } });
    expect(net.connected).toEqual([PUBLIC]);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-test")).toBe("yes");
    expect(await response.text()).toBe("<p>hello</p>");
  });

  it("never connects when a name points to a private address, or to a public and a private one", async () => {
    const net = fakeTransport(() => ({ body: Buffer.from("secret") }));
    const fetcher = createSafeFetcher({
      resolver: fakeResolver({ "inside.example.com": ["10.0.0.5"], "mixed.example.com": [PUBLIC, "10.0.0.5"], "meta.example.com": ["169.254.169.254"] }).resolver,
      transport: net.transport,
    });
    for (const host of ["inside", "mixed", "meta"]) {
      await expect(fetcher(`https://${host}.example.com/`)).rejects.toBeInstanceOf(UnsafeAddressError);
    }
    expect(net.connected).toEqual([]);
  });

  it("opens nothing for another scheme, another port or a password", async () => {
    const net = fakeTransport(() => ({}));
    const fetcher = createSafeFetcher({ resolver: fakeResolver({ "a.example.com": [PUBLIC] }).resolver, transport: net.transport });
    for (const address of ["ftp://a.example.com/", "https://a.example.com:8080/", "http://a.example.com:22/", "https://u:p@a.example.com/"]) {
      await expect(fetcher(address)).rejects.toBeInstanceOf(UnsafeAddressError);
    }
    expect(net.opened).toEqual([]);
    await expect(fetcher("http://a.example.com:80/")).resolves.toBeInstanceOf(Response);
  });

  it("unpacks a gzip answer, and gives no body to a 204 or a 304", async () => {
    const html = "<p>" + "pricing ".repeat(200) + "</p>";
    const zipped = fakeTransport(() => ({ headers: { "content-encoding": "gzip", "content-length": "99", "content-type": "text/html" }, body: gzipSync(html) }));
    const fetcher = createSafeFetcher({ resolver: fakeResolver({ "a.example.com": [PUBLIC] }).resolver, transport: zipped.transport });
    const response = await fetcher("https://a.example.com/");
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(await response.text()).toBe(html);

    const empty = createSafeFetcher({ resolver: fakeResolver({ "a.example.com": [PUBLIC] }).resolver, transport: fakeTransport(() => ({ status: 304 })).transport });
    expect((await empty("https://a.example.com/")).body).toBeNull();
  });

  it("is a refusal, not a network fault, to fetchRaw", async () => {
    const net = fakeTransport(() => ({}));
    const fetcher = createSafeFetcher({ resolver: fakeResolver({ "inside.example.com": ["10.0.0.5"] }).resolver, transport: net.transport });
    expect(await fetchRaw(fetcher, "https://inside.example.com/", { timeoutMs: 1000 })).toEqual({ ok: false, failure: "network", unsafe: true });
  });
});

describe("the website reader and addresses that point inside", () => {
  const OWN = "https://notewell.example.com";
  const names = { "notewell.example.com": [PUBLIC], "other.example.com": [PUBLIC], "inside.example.com": ["10.0.0.5"], "both.example.com": [PUBLIC, "192.168.1.10"] };

  function setUp(routes: Record<string, () => Response>, table: Record<string, string[]> = names) {
    const time = fakeClock();
    const net = fakeFetch((url) => routes[url]?.(), time.clock.now);
    const lookup = fakeResolver(table);
    const reader = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: lookup.resolver });
    return { reader, calls: net.calls, asked: lookup.asked };
  }

  const open: Record<string, () => Response> = {
    [`${OWN}/robots.txt`]: () => textResponse(""),
    [`${OWN}/`]: () => htmlResponse("<h1>Notewell</h1>"),
    "https://other.example.com/robots.txt": () => textResponse(""),
    "https://other.example.com/": () => htmlResponse("<h1>Other</h1>"),
  };

  it("does not even ask robots.txt of a name that points to a private address, or to both a public and a private one", async () => {
    for (const host of ["inside", "both"]) {
      const { reader, calls } = setUp(open);
      const result = await reader.read(`https://${host}.example.com/`);
      expect(result).toMatchObject({ ok: false, reason: "unsafe_address" });
      expect(calls).toEqual([]);
    }
  });

  it("says 'could not be reached' for a name that does not resolve", async () => {
    const { reader, calls } = setUp(open);
    expect(await reader.read("https://nowhere.example.com/")).toMatchObject({ ok: false, reason: "network" });
    expect(calls).toEqual([]);
  });

  it("refuses a redirect to a private IP address and never requests it", async () => {
    for (const target of ["http://169.254.169.254/latest/meta-data/", "http://127.0.0.1/admin", "http://[::1]/", "http://10.0.0.5/", "http://2130706433/"]) {
      const { reader, calls } = setUp({ ...open, [`${OWN}/`]: () => redirectTo(target) });
      const result = await reader.read(`${OWN}/`);
      expect(result).toMatchObject({ ok: false, reason: "unsafe_address" });
      expect(calls.map((c) => c.url)).toEqual([`${OWN}/robots.txt`, `${OWN}/`]);
    }
  });

  it("refuses a redirect to a name that points inside, and to a name that points both ways", async () => {
    for (const target of ["https://inside.example.com/", "https://both.example.com/"]) {
      const { reader, calls } = setUp({ ...open, [`${OWN}/`]: () => redirectTo(target) });
      expect(await reader.read(`${OWN}/`)).toMatchObject({ ok: false, reason: "unsafe_address" });
      expect(calls.some((c) => c.url.includes("inside.") || c.url.includes("both."))).toBe(false);
    }
  });

  it("refuses a redirect to another scheme, a password or a port other than 80 and 443", async () => {
    for (const target of ["ftp://notewell.example.com/", "https://u:p@notewell.example.com/", "https://notewell.example.com:8080/", "http://notewell.example.com:22/", "file:///etc/passwd"]) {
      const { reader } = setUp({ ...open, [`${OWN}/`]: () => redirectTo(target) });
      expect(await reader.read(`${OWN}/`)).toMatchObject({ ok: false, reason: "unsafe_address" });
    }
  });

  it("follows an ordinary redirect, to another site on port 443 or 80 as well", async () => {
    const { reader } = setUp({ ...open, [`${OWN}/`]: () => redirectTo("https://other.example.com:443/") });
    expect(await reader.read(`${OWN}/`)).toMatchObject({ ok: true, page: { finalUrl: "https://other.example.com/" } });
    const second = setUp({ ...open, [`${OWN}/`]: () => redirectTo("http://other.example.com:80/"), "http://other.example.com/robots.txt": () => textResponse(""), "http://other.example.com/": () => htmlResponse("<h1>Other</h1>") });
    expect(await second.reader.read(`${OWN}/`)).toMatchObject({ ok: true });
  });

  it("follows 5 redirects and stops at the sixth", async () => {
    const chain = (length: number) => {
      const routes: Record<string, () => Response> = { ...open, [`${OWN}/`]: () => redirectTo(`${OWN}/r1`) };
      for (let i = 1; i <= length; i++) routes[`${OWN}/r${i}`] = () => (i === length ? htmlResponse("<h1>End</h1>") : redirectTo(`${OWN}/r${i + 1}`));
      return routes;
    };
    expect(await setUp(chain(5)).reader.read(`${OWN}/`)).toMatchObject({ ok: true, page: { finalUrl: `${OWN}/r5` } });
    expect(await setUp(chain(6)).reader.read(`${OWN}/`)).toMatchObject({ ok: false, reason: "too_many_redirects" });
  });

  it("ignores a robots.txt that redirects to a private address, and never requests it", async () => {
    const { reader, calls } = setUp({ ...open, [`${OWN}/robots.txt`]: () => redirectTo("http://169.254.169.254/robots.txt") });
    expect(await reader.read(`${OWN}/`)).toMatchObject({ ok: true });
    expect(calls.some((c) => c.url.includes("169.254"))).toBe(false);
  });

  it("checks again while connecting: a name that looked public a moment ago but now points inside is refused, and the site is not 'answering'", async () => {
    const connection = fakeTransport(() => ({ body: Buffer.from("<h1>never served</h1>") }));
    const rebinding = fakeResolver({ "notewell.example.com": ["10.0.0.5"] }).resolver; // what the connection's own lookup is told
    const before = fakeResolver({ "notewell.example.com": [PUBLIC] }).resolver; // what the look-up before the request was told
    const reader = createWebsiteReader({ fetcher: createSafeFetcher({ resolver: rebinding, transport: connection.transport }), resolver: before, clock: fakeClock().clock });
    const result = await reader.read(`${OWN}/`);
    expect(result).toMatchObject({ ok: false, reason: "unsafe_address" });
    expect(domainAnswers(result)).toBe(false);
    expect(connection.connected).toEqual([]);
  });
});
