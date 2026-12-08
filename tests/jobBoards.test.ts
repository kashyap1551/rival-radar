import { describe, expect, it } from "vitest";
import { boardOutcome, EMPTY_BOARD_NOTE, MORE_BOARD_ROLES_NOTE, NO_TEAM, readCareers } from "@/lib/selling/find";
import { rolesCountText } from "@/lib/selling/count";
import { MAX_ROLES } from "@/lib/selling/prompts";
import { boardOf, createJobBoardClient } from "@/lib/sources/jobBoards";
import { createWebsiteReader } from "@/lib/sources/website";
import { containsQuote } from "@/lib/evidence/verify";
import { fakeClock, fakeFetch, htmlResponse, jsonResponse, textResponse } from "./helpers/fakeNet";

// RR-14, part E2: the public job boards a careers page links to, on an invented network. Every company, role and answer here is invented, in the shapes each service documents.

type Routes = Record<string, () => Response>;

function net(routes: Routes) {
  const time = fakeClock();
  const fake = fakeFetch((url) => routes[url]?.(), time.clock.now);
  return { fetcher: fake.fetcher, clock: time.clock, calls: fake.calls };
}

const client = (routes: Routes) => {
  const n = net(routes);
  return { boards: createJobBoardClient({ fetcher: n.fetcher, clock: n.clock, minIntervalMs: 0 }), calls: n.calls };
};

describe("which board a page links to", () => {
  it("knows the three services' board addresses, and no other", () => {
    expect(boardOf(["https://acme.example.com/about", "https://boards.greenhouse.io/acme/jobs/123"])).toEqual({ provider: "greenhouse", token: "acme", url: "https://job-boards.greenhouse.io/acme" });
    expect(boardOf(["https://job-boards.greenhouse.io/acme"])).toMatchObject({ provider: "greenhouse", token: "acme" });
    expect(boardOf(["https://boards.greenhouse.io/embed/job_board?for=acme"])).toMatchObject({ token: "acme" });
    expect(boardOf(["https://jobs.lever.co/acme/abc-def"])).toMatchObject({ provider: "lever", token: "acme", url: "https://jobs.lever.co/acme" });
    expect(boardOf(["https://jobs.ashbyhq.com/Acme%20Labs"])).toMatchObject({ provider: "ashby", token: "Acme Labs", url: "https://jobs.ashbyhq.com/Acme%20Labs" });
    expect(boardOf(["https://greenhouse.io/acme", "https://jobs.lever.co.evil.example/acme", "https://jobs.lever.co/", "https://jobs.lever.co/..", "https://jobs.ashbyhq.com/%2e%2e%2fadmin", "mailto:jobs@acme.example.com"])).toBeNull();
  });
});

describe("reading a board", () => {
  it("reads Greenhouse's jobs and puts each in its department", async () => {
    const w = client({
      "https://boards-api.greenhouse.io/v1/boards/acme/jobs": () => jsonResponse(JSON.stringify({ jobs: [{ id: 1, title: "Backend Engineer" }, { id: 2, title: "Account Executive" }], meta: { total: 2 } })),
      "https://boards-api.greenhouse.io/v1/boards/acme/departments": () => jsonResponse(JSON.stringify({ departments: [{ id: 9, name: "Engineering", jobs: [{ id: 1 }] }, { id: 8, name: "Design", jobs: [] }] })),
    });
    expect(await w.boards.read(boardOf(["https://boards.greenhouse.io/acme"])!)).toEqual({ ok: true, roles: [{ title: "Backend Engineer", team: "Engineering" }, { title: "Account Executive", team: "" }] });
  });

  it("reads Lever's postings by their team, else their department", async () => {
    const w = client({ "https://api.lever.co/v0/postings/acme?mode=json": () => jsonResponse(JSON.stringify([{ text: "Backend Engineer", categories: { team: "Platform", department: "Engineering" } }, { text: "Account Executive", categories: { department: "Sales" } }, { text: "Office Manager" }])) });
    expect(await w.boards.read(boardOf(["https://jobs.lever.co/acme"])!)).toEqual({ ok: true, roles: [{ title: "Backend Engineer", team: "Platform" }, { title: "Account Executive", team: "Sales" }, { title: "Office Manager", team: "" }] });
  });

  it("reads Ashby's listed postings only", async () => {
    const w = client({ "https://api.ashbyhq.com/posting-api/job-board/acme": () => jsonResponse(JSON.stringify({ jobs: [{ title: "Backend Engineer", department: "Engineering", team: "Platform", isListed: true }, { title: "Hidden role", department: "Sales", isListed: false }] })) });
    expect(await w.boards.read(boardOf(["https://jobs.ashbyhq.com/acme"])!)).toEqual({ ok: true, roles: [{ title: "Backend Engineer", team: "Engineering" }] });
  });

  it("says why when a board cannot be read", async () => {
    const lever = boardOf(["https://jobs.lever.co/acme"])!;
    expect(await client({ "https://api.lever.co/v0/postings/acme?mode=json": () => jsonResponse("{}", 404) }).boards.read(lever)).toEqual({ ok: false, reason: "it answered 404" });
    expect(await client({ "https://api.lever.co/v0/postings/acme?mode=json": () => jsonResponse('{"not":"a list"}') }).boards.read(lever)).toEqual({ ok: false, reason: "it sent an answer that could not be read" });
  });
});

const HOST = "acme.example.com";
const careersWith = (href: string): Routes => ({
  [`https://${HOST}/robots.txt`]: () => textResponse("User-agent: *\nAllow: /"),
  [`https://${HOST}/`]: () => htmlResponse('<html><head><title>Acme</title></head><body><a href="/careers">Careers</a><h1>Acme records calls</h1></body></html>'),
  [`https://${HOST}/careers`]: () => htmlResponse(`<html><head><title>Careers at Acme</title></head><body><h1>Careers at Acme</h1><p>Our open roles load below.</p><a href="${href}">See open roles</a></body></html>`),
});

describe("a careers page that links to a board", () => {
  const LEVER = "https://api.lever.co/v0/postings/acme?mode=json";
  const AT = Date.parse("2026-12-08T10:00:00Z");

  async function read(routes: Routes) {
    const n = net(routes);
    const web = createWebsiteReader({ fetcher: n.fetcher, clock: n.clock, resolver: null, minIntervalMs: 0 });
    return readCareers({ domain: HOST }, { web, boards: createJobBoardClient({ fetcher: n.fetcher, clock: n.clock, minIntervalMs: 0 }), now: () => AT });
  }

  it("counts the board's roles by team, each quoted from the saved list, with no AI", async () => {
    const found = await read({ ...careersWith("https://jobs.lever.co/acme"), [LEVER]: () => jsonResponse(JSON.stringify([{ text: "Backend Engineer", categories: { team: "engineering" } }, { text: "Account Executive", categories: { team: "Sales" } }, { text: "Platform Engineer", categories: { team: "Engineering" } }])) });
    expect(found.sources.map((s) => s.what)).toEqual(["careers page", "Lever job board"]);
    const outcome = boardOutcome({ competitor: "Acme", domain: HOST, board: found.board!, notes: found.notes });
    expect(outcome).toMatchObject({ board: "Lever", page: { url: "https://jobs.lever.co/acme" }, counts: { aiRoles: 0, kept: 3 }, notes: [] });
    for (const role of outcome.roles) expect(containsQuote(outcome.page!.text, role.quote)).toBe(true);
    expect(rolesCountText("Acme", outcome)).toBe("Acme lists 3 open roles on its Lever job board (read on 8 December 2026): Engineering 2, Sales 1.");
  });

  it("says that an empty board lists nothing, and keeps the first 60 of a long one", async () => {
    const empty = await read({ ...careersWith("https://jobs.lever.co/acme"), [LEVER]: () => jsonResponse("[]") });
    expect(boardOutcome({ competitor: "Acme", domain: HOST, board: empty.board!, notes: [] }).notes).toEqual([EMPTY_BOARD_NOTE("Lever")]);
    const many = await read({ ...careersWith("https://jobs.lever.co/acme"), [LEVER]: () => jsonResponse(JSON.stringify(Array.from({ length: 75 }, (_, i) => ({ text: `Invented role ${i}` })))) });
    const outcome = boardOutcome({ competitor: "Acme", domain: HOST, board: many.board!, notes: [] });
    expect(outcome.roles).toHaveLength(MAX_ROLES);
    expect(outcome.roles[0].team).toBe(NO_TEAM);
    expect(outcome.notes).toEqual([MORE_BOARD_ROLES_NOTE(75)]);
  });

  it("falls back to the page itself when the board cannot be read, and says so", async () => {
    const found = await read({ ...careersWith("https://jobs.lever.co/acme"), [LEVER]: () => jsonResponse("down", 500) });
    expect(found.board).toBeUndefined();
    expect(found.page).not.toBeNull();
    expect(found.notes).toEqual(["The careers page links to a Lever job board, which could not be read (it answered 500)."]);
  });

  it("reads no board when the page links to none", async () => {
    const found = await read(careersWith("https://acme.example.com/apply"));
    expect(found.board).toBeUndefined();
    expect(found.notes).toEqual([]);
  });
});
