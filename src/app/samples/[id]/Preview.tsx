import { buildBrief } from "@/lib/brief/brief";
import { shownVerdict } from "@/lib/brief/verdict";
import type { Report } from "@/lib/report/types";
import { sampleBanner } from "@/lib/samples/banner";
import { card, title } from "../../styles";
import { Matters } from "../../run/[id]/Matters";

// What a sample report answers, drawn when the site is built (RR-71): on a slow phone this stands on the screen while the report's own code loads. The report then takes its place.
export function Preview({ report }: { report: Report }) {
  const brief = buildBrief(report);
  return (
    <div className="no-print" data-preview="">
      {/* One paragraph holds the headline and what the sample says of itself: it is the largest thing drawn, so the report that replaces it later brings nothing larger (RR-78). */}
      <p className={`mt-3 ${title} leading-5`}>
        <span className="leading-8">{shownVerdict(report, brief) ?? brief.headline}</span>
        <br />
        <span className="text-sm font-medium">{sampleBanner(report)}</span>
      </p>
      <div className={`b-matters ${card} mt-5`}>
        <Matters report={report} brief={brief} id="preview" links={false} />
      </div>
    </div>
  );
}
