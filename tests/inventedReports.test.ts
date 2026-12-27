import { describe, expect, it } from "vitest";
import { parseReportFile } from "@/lib/report/file";
import { INVENTED, inventedFile, type InventedName } from "./helpers/inventedReports";

// RR-67: the three invented reports that the walks and the later tests use (rich evidence, almost nothing readable, evidence that contradicts itself). They are made by the
// real assembler, so these checks say that the data still is what its name says.

const names = Object.keys(INVENTED) as InventedName[];
const opened = (name: InventedName) => {
  const result = parseReportFile(inventedFile(name));
  if (!result.ok) throw new Error(`${name}: ${result.message}`);
  return result.report;
};

describe("the invented reports", () => {
  it("are saved files that the site can open, with no claim dropped by the quote check", () => {
    for (const name of names) expect(opened(name).sources.claimsDropped, name).toBe(0);
  });

  it("use only reserved addresses", () => {
    for (const name of names) {
      for (const [, host] of inventedFile(name).matchAll(/https?:\/\/([^/"\s]+)/g)) {
        expect(host, `${name}: ${host}`).toMatch(/(^|\.)example\.(com|org|net)$|^apps\.apple\.com$|^web\.archive\.org$/);
      }
    }
  });

  it("are rich, thin and contradicting, as their names say", () => {
    expect(opened("rich").competitors).toHaveLength(6);
    expect(opened("rich").claims.length).toBeGreaterThan(25);
    expect(opened("thin").claims).toHaveLength(1);
    expect(opened("thin").lessons).toHaveLength(0);
    const shiftnook = opened("contradict").pricing.find((row) => row.competitor === "Shiftnook")!;
    expect(shiftnook.plans.map((plan) => plan.name)).toEqual(["Team", "Team"]);
  });
});
