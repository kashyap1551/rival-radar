import { describe, expect, it } from "vitest";
import { assembleReport, evidenceOf, motionOf, offerGrid } from "@/lib/report/assemble";
import { buildEvidence, evidenceItems, evidenceLines, featureCounts } from "@/lib/report/evidence";
import { exportReportJson, parseReportFile } from "@/lib/report/file";
import { reportToMarkdown } from "@/lib/report/markdown";
import { createMemoryStore } from "@/lib/run/store";
import { withAllSteps } from "@/lib/run/steps";
import { STEP_IDS, type RunRecord } from "@/lib/run/types";
import { ACME_CAREERS, LESSONS, NOW, readRun, readRunWithOfferAndSelling } from "./helpers/reportRun";

// RR-06, part C: the features and the open roles in the evidence, the grid, the rows of how they sell, and the Markdown.

// No lessons: the invented lessons of the other tests cite the ids of another invented world.
const finished = () => readRunWithOfferAndSelling();

describe("the features and roles as evidence", () => {
  const built = evidenceOf(readRunWithOfferAndSelling());

  it("gives each feature a claim id after the facts and changes of its competitor, with its quote and kind", () => {
    const acme = built.features.filter((f) => f.domain === "acme.example.com");
    expect(acme.map((f) => [f.name, f.claim.kind, f.claim.quote])).toEqual([
      ["call recording", "fact", "Call recording for every call"],
      ["team folders", "reading", "Team folders to share calls"],
      ["invoice reminders", "fact", "Invoice reminders by email"],
    ]);
    const lastAcmeFact = Math.max(...[...built.facts, ...built.changes].filter((e) => e.domain === "acme.example.com").map((e) => Number(e.claim.id.slice(1))));
    expect(Math.min(...acme.map((f) => Number(f.claim.id.slice(1))))).toBeGreaterThan(lastAcmeFact);
    expect(acme[0].claim.text).toBe("Lists call recording: It records every call.");
    // Bolt's claims come after all of Acme's.
    expect(Math.min(...built.features.filter((f) => f.domain === "bolt.example.com").map((f) => Number(f.claim.id.slice(1))))).toBeGreaterThan(Number(acme[2].claim.id.slice(1)));
  });

  it("numbers every claim once, and the report and the lessons are shown the same ids", () => {
    const report = assembleReport(readRunWithOfferAndSelling());
    const ids = [...built.facts.map((f) => f.claim.id), ...built.changes.map((c) => c.claim.id), ...built.features.map((f) => f.claim.id)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(report.claims.map((c) => c.id)).toEqual([...ids].sort());
    expect(evidenceItems(built).map((i) => i.id)).toEqual([...report.claims.map((c) => c.id), ...report.counted.map((n) => n.id)]);
  });

  it("sets aside a feature whose quote is not found again in the saved page, and a role whose line is not found in the saved careers page", () => {
    const run = readRunWithOfferAndSelling();
    const offer = run.evidence!.offer!["acme.example.com"];
    const selling = run.evidence!.selling!["acme.example.com"];
    const changed: RunRecord = {
      ...run,
      evidence: {
        ...run.evidence!,
        offer: { ...run.evidence!.offer!, "acme.example.com": { ...offer, claims: [...offer.claims, { ...offer.claims[0], name: "dialer", text: "It dials.", quote: "Power dialer for every call" }] } },
        selling: { ...run.evidence!.selling!, "acme.example.com": { ...selling, roles: [...selling.roles, { title: "Designer", team: "Design", quote: "Product Designer" }] } },
      },
    };
    const again = evidenceOf(changed);
    expect(again.features).toHaveLength(built.features.length);
    expect(again.roles.find((r) => r.domain === "acme.example.com")?.roles).toHaveLength(3);
    expect(again.setAside.map((s) => [s.competitor, s.text, s.reason])).toEqual([
      ["Acme", "It dials.", "its quote was not found again in the saved page"],
      ["Acme", "Designer", "its line was not found again in the saved careers page"],
    ]);
  });

  it("counts the open roles by code, one counted number for each competitor that has some, with an id", () => {
    const roles = built.roles;
    expect(roles.map((r) => [r.competitor, r.roles.length])).toEqual([["Acme", 3]]);
    const count = built.counts.find((n) => n.id === roles[0].countId)!;
    expect(count).toMatchObject({ competitor: "Acme", text: "Acme lists 3 open roles on its careers page (read on 6 December 2026): Engineering 2, Sales 1." });
  });

  it("counts which features the pages list across competitors, only when at least 2 competitors had features, and never says that a feature is missing", () => {
    const texts = built.counts.filter((n) => n.competitor === null && /feature/i.test(n.text)).map((n) => n.text);
    // The count of features on one competitor's pages only is not given to the lessons (RR-07, part B2): names are matched as written, so it is inflated. The grid keeps its mark.
    expect(texts).toEqual(["Features listed on the most competitors' pages, among 2 competitors with features found: call recording (2: Acme, Bolt)."]);
    expect(built.counts.map((n) => n.text).join(" ")).not.toMatch(/one competitor only/);
    expect(texts.join(" ")).not.toMatch(/\bno\b|lack|missing|not offer/i);
    // One competitor with features is nothing to compare.
    expect(featureCounts(built.features.filter((f) => f.domain === "acme.example.com"), ["Acme"])).toEqual([]);
    // Nothing is counted for a report that has no offer.
    expect(buildEvidence([]).counts).toEqual([]);
    expect(evidenceOf(readRun()).features).toEqual([]);
  });

  it("shows the lessons the facts before the features when the room is small", () => {
    const items = evidenceItems(built);
    const featureIds = new Set(built.features.map((f) => f.claim.id));
    const full = evidenceLines(items, 100_000);
    expect(full.lines.length).toBe(items.length);
    // With room for about half, every competitor's first lines come first: no feature is shown before a fact of its competitor.
    const small = evidenceLines(items, 900);
    const shown = items.filter((i) => small.shown.has(i.id));
    expect(shown.length).toBeLessThan(items.length);
    for (const competitor of ["Acme", "Bolt"]) {
      const own = items.filter((i) => i.competitor === competitor);
      const lastShown = own.findLastIndex((i) => small.shown.has(i.id));
      for (const item of own.slice(0, lastShown + 1)) if (!featureIds.has(item.id)) expect(small.shown.has(item.id)).toBe(true);
    }
  });
});

describe("the feature grid", () => {
  it("has a row for each feature, the ones on most competitors' pages first, and marks a feature that only one competitor lists", () => {
    const grid = offerGrid(evidenceOf(readRunWithOfferAndSelling()));
    expect(grid.map((f) => [f.name, Object.keys(f.claimIdByCompetitor), f.onlyOne])).toEqual([
      ["call recording", ["Acme", "Bolt"], null],
      ["invoice reminders", ["Acme"], "Acme"],
      ["payment links", ["Bolt"], "Bolt"],
      ["team folders", ["Acme"], "Acme"],
    ]);
  });

  it("marks nothing as 'only one' when only one competitor had features to compare", () => {
    const run = readRunWithOfferAndSelling();
    const one: RunRecord = { ...run, evidence: { ...run.evidence!, offer: { "acme.example.com": run.evidence!.offer!["acme.example.com"] } } };
    expect(offerGrid(evidenceOf(one)).every((f) => f.onlyOne === null)).toBe(true);
  });

  it("writes the same feature once when two sites name it a little differently, and keeps the first name", () => {
    const run = readRunWithOfferAndSelling();
    const bolt = run.evidence!.offer!["bolt.example.com"];
    const renamed: RunRecord = { ...run, evidence: { ...run.evidence!, offer: { ...run.evidence!.offer!, "bolt.example.com": { ...bolt, claims: [{ ...bolt.claims[0], name: "call-recordings" }, bolt.claims[1]] } } } };
    const row = offerGrid(evidenceOf(renamed)).find((f) => Object.keys(f.claimIdByCompetitor).length === 2)!;
    expect(row.name).toBe("call recording");
  });
});

describe("how they sell", () => {
  const report = assembleReport(readRunWithOfferAndSelling());

  it("reads the sales motion from the fact that states it, and a demo from the words of a kept fact; a trial comes from the pricing facts", () => {
    const [acme, bolt] = report.selling;
    expect(acme).toMatchObject({ competitor: "Acme", motion: "both", freeTrial: "yes", demoCall: "yes" });
    expect(report.claims.find((c) => c.id === acme.motionClaimId)?.quote).toBe("Sign up and pay online or talk to sales");
    expect(report.claims.find((c) => c.id === acme.demoClaimId)?.quote).toBe("Book a demo with our team");
    expect(report.claims.find((c) => c.id === acme.trialClaimId)?.quote).toBe("Start a free trial");
    expect(bolt).toMatchObject({ competitor: "Bolt", motion: "unknown", freeTrial: "unknown", demoCall: "unknown", motionClaimId: null, demoClaimId: null, openRoles: [] });
  });

  it("counts the open roles by team, each count citing the counted number it was counted into, and keeps each role with its words", () => {
    const acme = report.selling[0];
    expect(acme.openRoles).toEqual([{ team: "Engineering", count: 2, claimIds: [acme.rolesCountId] }, { team: "Sales", count: 1, claimIds: [acme.rolesCountId] }]);
    expect(report.counted.find((n) => n.id === acme.rolesCountId)?.text).toContain("Acme lists 3 open roles");
    expect(acme.roles).toHaveLength(3);
    expect(acme.careers).toEqual({ url: "https://acme.example.com/careers", capturedAt: "2026-12-06T10:30:00.000Z" });
  });

  it("says why there is no careers page, and lists the page that was read among the sources", () => {
    const bolt = report.selling[1];
    expect(bolt).toMatchObject({ careers: null, rolesCountId: null, roles: [], notes: ["No careers page was found. The links of the home page, /careers, /jobs and /about/careers were tried."] });
    expect(report.sources.used.find((s) => s.url === "https://acme.example.com/careers")).toEqual({ url: "https://acme.example.com/careers", what: "Acme: careers page", capturedAt: "2026-12-06T10:30:00.000Z", readFromArchive: false });
    expect(report.sources.couldNotRead).toContainEqual({ what: "Careers page of Bolt", reason: "No careers page was found. The links of the home page, /careers, /jobs and /about/careers were tried." });
  });

  it("counts what the offer and selling checks set aside with the claims that were dropped", () => {
    const before = assembleReport(readRun()).sources.claimsDropped;
    // Acme's offer: 1 refused by the rules and 1 dropped after the support check; Bolt's offer: none; Acme's roles: 1 refused.
    expect(report.sources.claimsDropped).toBe(before + 2 + 0 + 1);
  });

  it("leaves the offer and how they sell empty for a report whose steps did not run, and says which steps ran", () => {
    const bare = assembleReport(readRun());
    expect(bare.offer).toEqual([]);
    expect(bare.selling).toEqual([]);
    expect(bare.offerRead).toBeUndefined();
    expect(report.offerRead).toBe(true);
  });

  it("reads a sales motion only as far as the fact's own sentence says it", () => {
    expect(motionOf("Anyone can sign up and pay online.")).toBe("self-serve");
    expect(motionOf("It is self-serve.")).toBe("self-serve");
    expect(motionOf("Customers must talk to sales.")).toBe("talk to sales");
    expect(motionOf("You can contact sales for a quote.")).toBe("talk to sales");
    expect(motionOf("It is both self-serve and talk to sales.")).toBe("both");
    expect(motionOf("Sign up online, or talk to our sales team for large plans.")).toBe("both");
    expect(motionOf("Customers buy it.")).toBe("unknown");
  });
});

describe("the saved file and the Markdown with the offer and how they sell", () => {
  const report = assembleReport(finished());

  it("reads back the same, and a file saved before these fields existed still opens", () => {
    expect(parseReportFile(exportReportJson(report, new Date(NOW)))).toEqual({ ok: true, report: JSON.parse(JSON.stringify(report)) });
    const old = JSON.parse(exportReportJson(assembleReport({ ...readRun(), evidence: { ...readRun().evidence!, lessons: LESSONS } }), new Date(NOW)));
    expect(parseReportFile(JSON.stringify(old)).ok).toBe(true);
    const damaged = JSON.parse(exportReportJson(report, new Date(NOW)));
    damaged.report.selling[0].careers = { url: "x" };
    expect(parseReportFile(JSON.stringify(damaged)).ok).toBe(false);
  });

  it("has the grid with each feature's words and the roles with their lines, and matches its snapshot", () => {
    const text = reportToMarkdown(report);
    expect(text).toContain("## 4. Offer");
    expect(text).toContain("### call recording");
    expect(text).toContain("### invoice reminders (Under this name, only on Acme's pages)");
    expect(text).toContain("> Call recording for every call");
    expect(text).toContain("- **Bolt:** Not listed on the pages read");
    expect(text).toContain("**Partly stated.**");
    expect(text).toContain("## 5. How they sell");
    expect(text).toContain("> Senior Backend Engineer");
    expect(text).toContain("- **Demo:** Shown on the pages read.");
    expect(text).toContain("No careers page was found.");
    expect(text).not.toContain("Not in this report yet.");
    expect(reportToMarkdown(report)).toBe(text);
    expect(text).toMatchSnapshot();
  });

  it("says 'part of the full report only' for a free brief, and 'no feature could be kept' when the step ran and kept none", () => {
    const brief = reportToMarkdown(assembleReport({ ...readRun("brief"), evidence: { ...readRun().evidence!, lessons: LESSONS } }));
    expect(brief.match(/Part of the full report only\./g)).toHaveLength(2);
    const run = readRunWithOfferAndSelling();
    const none: RunRecord = { ...run, evidence: { ...run.evidence!, offer: Object.fromEntries(Object.entries(run.evidence!.offer!).map(([k, o]) => [k, { ...o, claims: [] }])) } };
    expect(reportToMarkdown(assembleReport(none))).toContain("No feature could be kept from the pages read.");
  });
});

describe("a report saved before the offer and how they sell existed", () => {
  const older = (statuses: Partial<Record<string, "done" | "waiting">>): RunRecord => {
    const run = readRun();
    const steps = Object.fromEntries(Object.entries(run.steps).filter(([id]) => id !== "offer" && id !== "selling")) as RunRecord["steps"];
    for (const [id, status] of Object.entries(statuses)) steps[id as keyof RunRecord["steps"]] = { ...steps[id as keyof RunRecord["steps"]], status: status! };
    return { ...run, steps };
  };

  it("is given the two steps as 'not built' when it was finished, so that they do not run on it", () => {
    const run = withAllSteps(older({ verify: "done", lessons: "done", assemble: "done" }));
    expect(STEP_IDS.every((id) => run.steps[id])).toBe(true);
    expect(run.steps.offer).toMatchObject({ status: "not_built", message: "Not built yet." });
    expect(run.steps.selling.status).toBe("not_built");
  });

  it("is given them as 'waiting' when it is still part way through, so that it goes on and runs them", () => {
    const run = withAllSteps(older({ tags: "done", verify: "waiting", lessons: "waiting", assemble: "waiting" }));
    expect(run.steps.offer.status).toBe("waiting");
    expect(run.steps.selling.status).toBe("waiting");
  });

  it("comes back as the same report when nothing is missing, and the store gives every report all its steps", async () => {
    const run = readRun();
    expect(withAllSteps(run)).toBe(run);
    const store = createMemoryStore();
    const old = older({});
    await store.put(old);
    expect(Object.keys((await store.get(old.id))!.steps)).toEqual(expect.arrayContaining([...STEP_IDS]));
    expect((await store.list())[0].steps.offer).toBeDefined();
  });
});

describe("the careers fixture", () => {
  it("is the text the roles' quotes are found in", () => {
    for (const role of readRunWithOfferAndSelling().evidence!.selling!["acme.example.com"].roles) expect(ACME_CAREERS).toContain(role.quote);
  });
});
