import Link from "next/link";
import { MailText } from "./AccessCodeWhere";
import { link } from "./styles";
import { FOOTER } from "./wording";

// The lines at the foot of every page (RR-61: who built the site, and the way to the case study; RR-63: that the site is still being built). The home page puts it in its own footer, the other pages under their content (Frame.tsx).
// Not printed: a printed report has its own foot.
export function SiteFooterLine() {
  return (
    <div className="footer-lines">
      <p>{FOOTER.building}</p>
      <p>
        {FOOTER.by}{" · "}
        <a href={FOOTER.href} className={link} rel="noopener">
          {FOOTER.link}
        </a>
      </p>
      <p>
        <MailText text={FOOTER.wrong} />{" "}
        <Link href="/privacy" className={link}>
          {FOOTER.privacy}
        </Link>
      </p>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer no-print">
      <SiteFooterLine />
    </footer>
  );
}
