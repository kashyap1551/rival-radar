import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildKit, leaks, reportSections } from "../src/lib/blindkit/kit";
import { parseReportFile } from "../src/lib/report/file";
import { reportToMarkdown } from "../src/lib/report/markdown";

// RR-56: the blind comparison kit, from the saved US sample and a chat answer that the owner puts in private/blind-kit/chat-answer.txt. No network, no AI, no key. Writes only to private/blind-kit/ (git ignores it).
//
//   npx tsx scripts/blindKit.ts            makes question.txt and report-text.txt, and, once chat-answer.txt has the assistant's reply, the three sheets and the key
//   npx tsx scripts/blindKit.ts --seed 7   a different order of A and B (the default is 1216)
//
// Do not open key.json until the three answer files are back: scripts/blindKitTally.ts reads it.

const DIR = "private/blind-kit";
const SECTIONS = [1, 3, 6, 7]; // Market on one page, Pricing ladder, Customer voice, Lessons for you
const seedAt = process.argv.indexOf("--seed");
const seed = seedAt > 0 ? Number(process.argv[seedAt + 1]) : 1216;
if (!Number.isInteger(seed)) throw new Error("--seed must be a whole number.");

const text = readFileSync("public/samples/us-meeting-notes.json", "utf8");
const opened = parseReportFile(text);
if (!opened.ok) throw new Error(opened.message);
const report = opened.report;

mkdirSync(DIR, { recursive: true });
const where = /United States/.test(report.idea) ? "" : " I would sell it in the United States.";
const question = `I am thinking of starting this business: ${report.idea.trim()}${where} Who are my main competitors? What do they charge? What do their customers like and complain about? And what should I learn from this before I start?`;
const reportText = reportSections(reportToMarkdown(report), SECTIONS);
writeFileSync(`${DIR}/question.txt`, `${question}\n`);
writeFileSync(`${DIR}/report-text.txt`, `${reportText}\n`);
const chatPath = `${DIR}/chat-answer.txt`;
if (!existsSync(chatPath)) writeFileSync(chatPath, "");

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
console.log(`question.txt: ${words(question)} words`);
console.log(`report-text.txt: ${words(reportText)} words (sections ${SECTIONS.join(", ")} of the saved US sample)`);
const found = leaks(reportText, true);
if (found.length > 0) console.log(`The report text would give its side away: ${found.join(", ")}`);

const chat = readFileSync(chatPath, "utf8");
if (chat.trim() === "") {
  console.log(`\nNo sheets made: ${chatPath} is empty. Put the question from question.txt to a chat assistant, paste its whole reply in that file, and run this again.`);
  process.exit(0);
}
console.log(`chat-answer.txt: ${words(chat)} words`);
const kit = buildKit({ question, reportText, chatText: chat, seed, sheets: 3 });
kit.sheets.forEach((html, i) => writeFileSync(`${DIR}/sheet-${i + 1}.html`, html));
writeFileSync(`${DIR}/key.json`, `${JSON.stringify(kit.key, null, 2)}\n`);
console.log(`\nMade sheet-1.html to sheet-3.html and key.json in ${DIR}/. Send one sheet to each founder. Do not open key.json yet.`);
console.log("Tokens used: 0 (no AI, no network).");
