import { readFileSync } from "node:fs";
import { agreement, disagreements, type Labels } from "../src/lib/tagtest/agree";

// RR-54: how much two people agree on the fresh tag test set. `npx tsx scripts/agreeTagLabels.ts private/tag-labels-2-AB.json private/tag-labels-2-CD.json`
// Prints the agreement and the texts to settle. No network, no AI. Open the key (private/tag-labels-2.key.json) only after this.

const [fileA, fileB] = process.argv.slice(2);
if (!fileA || !fileB) {
  console.error("Give the two label files.");
  process.exit(1);
}
const read = (file: string) => JSON.parse(readFileSync(file, "utf8")) as { labeler: string; answers: Labels };
const a = read(fileA);
const b = read(fileB);
const got = agreement(a.answers, b.answers);
const pct = (x: number) => `${Math.round(x * 100)}%`;
console.log(`${a.labeler} and ${b.labeler}: ${got.texts} texts answered by both.`);
console.log(`About the product: ${pct(got.about.agree)} agree, kappa ${got.about.kappa.toFixed(2)}`);
console.log(`Tone: ${pct(got.sentiment.agree)} agree, kappa ${got.sentiment.kappa.toFixed(2)}`);
console.log(`Topics: ${pct(got.topics.exact)} the same set, ${pct(got.topics.jaccard)} overlap`);
const diff = disagreements(a.answers, b.answers);
console.log(`To settle together (${diff.length}): ${diff.map((d) => `${d.id} (${d.fields.join(", ")})`).join("; ") || "none"}`);
