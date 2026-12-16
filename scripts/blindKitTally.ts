import { readFileSync } from "node:fs";
import { tally, type KitAnswers, type KitKey } from "../src/lib/blindkit/kit";

// RR-56: reads the three answer files that the founders sent back and the key, and says how many chose the report, the chat answer, or "about the same". Run it only when all three are in.
//
//   npx tsx scripts/blindKitTally.ts private/blind-kit-sheet-1-XY.json private/blind-kit-sheet-2-AB.json private/blind-kit-sheet-3-CD.json

const files = process.argv.slice(2);
if (files.length < 3) throw new Error("Give the three answer files.");
const key = JSON.parse(readFileSync("private/blind-kit/key.json", "utf8")) as KitKey;
const answers = files.map((f) => JSON.parse(readFileSync(f, "utf8")) as KitAnswers);
const result = tally(key, answers);

const line = (label: string, c: { report: number; chat: number; same: number }) => `${label.padEnd(44)} report ${c.report} · chat answer ${c.chat} · about the same ${c.same}`;
console.log(line("Which would you trust more?", result.trust));
console.log(line("Which found more that you did not know?", result.found));
console.log(line("Which would save you more time?", result.time));
console.log(`\nGuessed which one a tool made: ${result.guessedRight} right of ${result.guessed} who guessed. (Three founders say little: read it as a first look, not a measure.)`);
for (const a of answers) {
  const side = key.sheets.find((s) => s.sheet === a.sheet)!.report;
  const says = (c: string) => (c === "same" ? "about the same" : c === side ? "the report" : "the chat answer");
  console.log(`\nSheet ${a.sheet} (${a.who}; the report was ${side}): trust ${says(a.trust)}; found more ${says(a.found)}; saved time ${says(a.time)}`);
  for (const [q, why] of Object.entries(a.why)) console.log(`  ${q}: ${why}`);
}
