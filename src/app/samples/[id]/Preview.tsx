import { buildBrief } from "@/lib/brief/brief";
import { shownVerdict } from "@/lib/brief/verdict";
import type { Report } from "@/lib/report/types";
import { card, title } from "../../styles";
import { Matters } from "../../run/[id]/Matters";

// What a sample report answers, drawn when the site is built (RR-71): on a slow phone this stands on the screen while the report's own code loads. The report then takes its place.
export function Preview({ report }: { report: Report }) {
  const brief = buildBrief(report);
  return (
    <div className="no-print" data-preview="">
      <p className={`mt-3 ${title}`}>{shownVerdict(report, brief) ?? brief.headline}</p>
      <div className={`b-matters ${card} mt-5`}>
        <Matters report={report} brief={brief} id="preview" links={false} />
      </div>
    </div>
  );
}
