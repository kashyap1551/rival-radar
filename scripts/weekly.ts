import { statusOf } from "../src/lib/recheck/status";
import { createWebsiteReader } from "../src/lib/sources/website";
import { writeWeekly } from "../src/lib/weekly/run";
import { weeklySamples } from "../src/lib/weekly/samples";
import { CHANGES_FILE } from "../src/lib/weekly/types";

// npm run weekly      reads the pages of the three samples' competitors again and writes public/samples/changes.json (RR-21). It reads real websites. It uses no AI and no key.
// The GitHub Action .github/workflows/weekly.yml runs it once a week and commits that file.

async function main() {
  const { changes, read } = await writeWeekly({ file: CHANGES_FILE, samples: weeklySamples(), web: createWebsiteReader() });
  for (const { id, competitors } of changes.samples) {
    const pages = competitors.flatMap((c) => c.pages);
    const count = (status: ReturnType<typeof statusOf>) => pages.filter((p) => statusOf(p) === status).length;
    console.log(`${id}: ${count("changed")} pages with changes, ${count("same")} with none, ${count("unread")} not compared.`);
  }
  console.log(`${read} pages read. Written to ${CHANGES_FILE}. Tokens used: 0 (no AI).`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
