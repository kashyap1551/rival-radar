import { z } from "zod";
import { createThrottle, fetchRaw, realClock, type Clock, type Fetcher, type Throttle } from "./http";

// The public job boards of three hiring services (RR-14, part E2). A careers page that is built by scripts lists nothing a reader without scripts can see, but when it links to a
// board of Greenhouse, Lever or Ashby, that service publishes the same list as JSON, with no key (each service's documentation is quoted in docs/DECISIONS.md). Only the fixed
// addresses below are asked; the one part taken from a website is the company's name on the service, checked before it is used. Applicants are never read: these are job posts.

export type BoardProvider = "greenhouse" | "lever" | "ashby";

export const PROVIDER_NAMES: Record<BoardProvider, string> = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby" };

/** `token`: the company's name on the service. `url`: the board's own page, which a reader can open. */
export type Board = { provider: BoardProvider; token: string; url: string };

export type BoardRole = { title: string; team: string };

export type BoardRead = { ok: true; roles: BoardRole[] } | { ok: false; reason: string };

const TOKEN = /^(?!\.+$)[A-Za-z0-9][A-Za-z0-9 ._-]{0,79}$/;

const boardPage: Record<BoardProvider, (token: string) => string> = {
  greenhouse: (token) => `https://job-boards.greenhouse.io/${encodeURIComponent(token)}`,
  lever: (token) => `https://jobs.lever.co/${encodeURIComponent(token)}`,
  ashby: (token) => `https://jobs.ashbyhq.com/${encodeURIComponent(token)}`,
};

function tokenOf(address: string): { provider: BoardProvider; token: string } | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  const provider = host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io" ? "greenhouse" : host === "jobs.lever.co" ? "lever" : host === "jobs.ashbyhq.com" ? "ashby" : null;
  if (!provider) return null;
  let first = url.pathname.split("/").filter(Boolean)[0] ?? "";
  // A Greenhouse board set into a company's own page: /embed/job_board?for=name.
  if (provider === "greenhouse" && first === "embed") first = url.searchParams.get("for") ?? "";
  try {
    first = decodeURIComponent(first);
  } catch {
    return null;
  }
  return TOKEN.test(first) ? { provider, token: first } : null;
}

/** The first link to a board among the addresses given, or null. Pure. */
export function boardOf(addresses: readonly string[]): Board | null {
  for (const address of addresses) {
    const found = tokenOf(address);
    if (found) return { ...found, url: boardPage[found.provider](found.token) };
  }
  return null;
}

const named = z.object({ name: z.string() });
const greenhouseJobs = z.object({ jobs: z.array(z.object({ id: z.number(), title: z.string() })) });
const greenhouseDepartments = z.object({ departments: z.array(named.extend({ jobs: z.array(z.object({ id: z.number() })).default([]) })) });
const leverPostings = z.array(z.object({ text: z.string(), categories: z.object({ team: z.string().nullish(), department: z.string().nullish() }).nullish() }));
const ashbyBoard = z.object({ jobs: z.array(z.object({ title: z.string(), department: z.string().nullish(), team: z.string().nullish(), isListed: z.boolean().nullish() })) });

type Options = { fetcher?: Fetcher; clock?: Clock; throttle?: Throttle; timeoutMs?: number; minIntervalMs?: number };

export function createJobBoardClient(options: Options = {}) {
  const fetcher: Fetcher = options.fetcher ?? ((input, init) => fetch(input, init));
  const throttle = options.throttle ?? createThrottle(options.clock ?? realClock);
  const timeoutMs = options.timeoutMs ?? 15_000;
  const minIntervalMs = options.minIntervalMs ?? 1_000;

  async function json<T>(address: string, schema: z.ZodType<T>): Promise<T> {
    const response = await throttle(new URL(address).hostname, minIntervalMs, () => fetchRaw(fetcher, address, { timeoutMs, accept: "application/json" }));
    if (!response.ok) throw new Error(response.failure === "timeout" ? "it did not answer in time" : "it could not be reached");
    if (response.status !== 200) throw new Error(`it answered ${response.status}`);
    try {
      return schema.parse(JSON.parse(response.body));
    } catch {
      throw new Error("it sent an answer that could not be read");
    }
  }

  const readers: Record<BoardProvider, (token: string) => Promise<BoardRole[]>> = {
    // The list of jobs, and the list of departments with the jobs in each: a job in none of them has no team given.
    async greenhouse(token) {
      const base = `https://boards-api.greenhouse.io/v1/boards/${token}`;
      const { jobs } = await json(`${base}/jobs`, greenhouseJobs);
      const { departments } = await json(`${base}/departments`, greenhouseDepartments);
      const team = new Map(departments.flatMap((d) => d.jobs.map((job) => [job.id, d.name] as const)));
      return jobs.map((job) => ({ title: job.title, team: team.get(job.id) ?? "" }));
    },
    async lever(token) {
      const postings = await json(`https://api.lever.co/v0/postings/${token}?mode=json`, leverPostings);
      return postings.map((p) => ({ title: p.text, team: p.categories?.team || p.categories?.department || "" }));
    },
    // A post that is not listed is "only available via direct link", so it is left out.
    async ashby(token) {
      const { jobs } = await json(`https://api.ashbyhq.com/posting-api/job-board/${token}`, ashbyBoard);
      return jobs.filter((job) => job.isListed !== false).map((job) => ({ title: job.title, team: job.department || job.team || "" }));
    },
  };

  return {
    async read(board: Board): Promise<BoardRead> {
      try {
        return { ok: true, roles: await readers[board.provider](encodeURIComponent(board.token)) };
      } catch (error) {
        return { ok: false, reason: error instanceof Error ? error.message : "it could not be read" };
      }
    },
  };
}

export type JobBoardClient = ReturnType<typeof createJobBoardClient>;
