import { describe, expect, it } from "vitest";
import { AGREED_SEARCHES, candidatesFrom, findCandidates, isOnTopic, mergeCandidates, sharesAWord } from "@/lib/intake/candidates";
import { PROPOSE, PROPOSE_AGAIN } from "@/lib/intake/prompts";
import type { AppInfo } from "@/lib/sources/appstore";

// RR-65, part 5: the proposals of the first real run of the restaurant-scheduling idea missed Homebase and Sling, the two best-known free tools for small restaurants. Why, as far as
// the code goes: the App Store gave Homebase (and 7shifts, Shyft and When I Work), and the merge step dropped every product whose name and seller share no word with the idea; a brand's
// name holds none of them ("Homebase" by "Pioneer Works, Inc."). Sling was not in the store's answer at all, so only the AI could name it, and nothing in its instruction asked for the
// free tools a small business starts with. Invented store answers, no network, no AI.

const IDEA = "staff scheduling app for restaurants";

const app = (id: number, name: string, seller: string, sellerUrl: string, ratingCount = 1_000): AppInfo => ({ id, name, seller, sellerUrl, ratingCount }) as AppInfo;
const HOMEBASE = app(1, "Homebase", "Pioneer Works, Inc.", "https://joinhomebase.com/", 99_783);
const SEVEN = app(2, "7shifts", "7shifts, Inc.", "https://www.7shifts.com/", 31_405);
const CONCERT = app(3, "Tickets Now", "Gigs Ltd", "https://gigs.example.com/", 5_000);
const STAFF = app(4, "Restaurant Staff Scheduler", "Schedules Made Simple", "https://schedulesmadesimple.com/", 8);

/** The store's answers for three of the AI's search terms. */
const STORE: Record<string, AppInfo[]> = {
  "restaurant staff scheduling": [SEVEN, STAFF, CONCERT],
  "employee scheduling": [HOMEBASE, SEVEN],
  "shift scheduling app": [SEVEN, HOMEBASE],
};
const store = { discover: async (term: string) => ({ ok: true as const, apps: STORE[term] ?? [] }) };

describe("the App Store's products that join the proposals", () => {
  it("count the different search terms that gave each product", async () => {
    const { candidates } = await findCandidates(store as never, Object.keys(STORE), ["US"]);
    const by = Object.fromEntries(candidates.map((c) => [c.domain, c.searches]));
    expect(by).toEqual({ "7shifts.com": 3, "joinhomebase.com": 2, "schedulesmadesimple.com": 1, "gigs.example.com": 1 });
  });

  it("keep Homebase and 7shifts, which share no word with the idea, because two searches or more gave them", async () => {
    const { candidates } = await findCandidates(store as never, Object.keys(STORE), ["US"]);
    const homebase = candidates.find((c) => c.name === "Homebase")!;
    expect(sharesAWord(homebase, IDEA)).toBe(false);
    expect(isOnTopic(homebase, IDEA)).toBe(true);
    const merged = mergeCandidates([], candidates, 8, IDEA);
    expect(merged.raws.map((r) => r.domain)).toEqual(expect.arrayContaining(["joinhomebase.com", "7shifts.com", "schedulesmadesimple.com"]));
  });

  it("still leave out an off-topic product that one search gave and that shares no word", async () => {
    const { candidates } = await findCandidates(store as never, Object.keys(STORE), ["US"]);
    const merged = mergeCandidates([], candidates, 8, IDEA);
    expect(merged.raws.map((r) => r.domain)).not.toContain("gigs.example.com");
  });

  it("count a term once, whatever the number of countries it is searched in", () => {
    const found = [
      { country: "US" as const, app: HOMEBASE, term: "employee scheduling" },
      { country: "GB" as const, app: HOMEBASE, term: "Employee Scheduling" },
    ];
    expect(candidatesFrom(found)[0].searches).toBe(1);
    expect(isOnTopic(candidatesFrom(found)[0], IDEA)).toBe(false);
  });

  it("need at least AGREED_SEARCHES terms", () => {
    expect(AGREED_SEARCHES).toBe(2);
  });
});

describe("the instruction to the AI for names", () => {
  it("asks for the best-known products, including the free or low-cost ones a small business tries first", () => {
    const first = PROPOSE.user(IDEA, ["US"], 8, []);
    const again = PROPOSE_AGAIN.user(IDEA, ["US"], 8, [{ product: "7shifts", domain: "7shifts.com" }], []);
    for (const text of [first, again]) expect(text).toMatch(/best-known products of this market/);
    for (const text of [first, again]) expect(text).toMatch(/free or low-cost ones that a small business tries first/);
  });
});
