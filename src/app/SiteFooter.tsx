import { link } from "./styles";
import { FOOTER } from "./wording";

// The line at the foot of every page (RR-61): who built the site, and the way to the case study. The home page puts it in its own footer, the other pages under their content (Frame.tsx).
// Not printed: a printed report has its own foot.
export function SiteFooterLine() {
  return (
    <p>
      {FOOTER.by}{" · "}
      <a href={FOOTER.href} className={link} rel="noopener">
        {FOOTER.link}
      </a>
    </p>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer no-print">
      <SiteFooterLine />
    </footer>
  );
}
