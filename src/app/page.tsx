import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import homeBrief from "../../public/home-brief.png";
import { dateInWords } from "@/lib/facts/words";
import { briefCountsOf, heroPieceOf, labelCellOf, offerCellOf, PICTURE_SAMPLE, priceCellOf } from "@/lib/home/facts";
import { savedSamples } from "@/lib/home/samples";
import { SOURCE_KINDS } from "@/lib/report/sourceKinds";
import { sampleById } from "@/lib/samples/list";
import { AccessCard, HeroActions, LastCall, StartLink } from "./HomeActions";
import { Mark } from "./icons";
import { claimAnchor } from "./run/[id]/Brief";
import { share } from "./share";
import { SiteFooterLine } from "./SiteFooter";
import { link } from "./styles";
import { ThemeSwitch } from "./ThemeSwitch";
import { ANSWER_VIEW, BRIEF_VIEW, FRAME, HOME, HOME_LOOK as LOOK, REPORT_VIEW, UI } from "./wording";

// RR-29: the home page shares under the site's own name, and says where its own address is.
export const metadata: Metadata = share(UI.title, "/");

// The home page (RR-06, part D3; RR-16, part B.4; the calm look, RR-33): the headline and its two buttons beside one real piece of a sample report, what the product reads, a picture of a sample
// report, what the checks catch, and a place for the access code of a full report. The headline, the lead, the buttons and their help are approved by the reviewer (2026-12-07, RR-06 approved in
// RR-07). The page is light or dark as the visitor's setting says, like every other page. Every name, count and change on it is read by code from the saved samples (src/lib/home/facts.ts) when the
// site is built. The picture is made from a saved sample by scripts/heroPicture.ts. It is imported, so that its address changes when it is made again and no cache can serve the one before it.
export default function Home() {
  const saved = savedSamples();
  const pictured = saved.find((s) => s.id === PICTURE_SAMPLE)!;
  const counts = briefCountsOf(pictured.report);
  const piece = heroPieceOf(saved);
  const price = priceCellOf(saved);
  const offer = offerCellOf(saved);
  const label = labelCellOf(saved);

  return (
    <div className="home">
      <div className="home-wrap">
        <header className="home-header">
          <span className="brand">
            <span className="logo">
              <Mark />
            </span>
            {UI.title}
          </span>
          <nav aria-label={HOME.nav} className="home-links">
            <Link href="/samples">{FRAME.samples}</Link>
            <Link href="/plans">{FRAME.plans}</Link>
          </nav>
          <a href="#full" className="home-access">
            {HOME.enterCode}
          </a>
          <StartLink />
        </header>
      </div>

      <main>
        <div className="home-rule">
          <div className="home-wrap hero">
            <div className="hero-text">
              <h1 className="home-title">{HOME.headline}</h1>
              <p className="home-lead">{HOME.lead}</p>
              <HeroActions />
            </div>
            {piece ? (
              <aside className="piece" aria-label={LOOK.briefStatus} data-piece={piece.claimId}>
                <p className="piece-kicker">
                  <span>{LOOK.briefStatus}</span>
                  <span>{piece.competitor}</span>
                </p>
                <p className="piece-claim">{piece.claim}</p>
                <dl className="piece-pair">
                  <div>
                    <dt>
                      {LOOK.before}. {REPORT_VIEW.copyOf(dateInWords(piece.before.capturedAt))}
                    </dt>
                    <dd>{piece.before.quote}</dd>
                  </div>
                  <div className="piece-new">
                    <dt>
                      {LOOK.after}. {(piece.after.archived ? REPORT_VIEW.copyOf : REPORT_VIEW.readOn)(dateInWords(piece.capturedAt))}
                    </dt>
                    <dd>{piece.after.quote}</dd>
                  </div>
                </dl>
                <p className="piece-source">
                  {LOOK.source}: <span className="as-written">{piece.domain}</span>
                  {piece.page ? `, ${piece.page.toLowerCase()}` : ""}. {(piece.after.archived ? REPORT_VIEW.copyOf : REPORT_VIEW.readOn)(dateInWords(piece.capturedAt))}
                </p>
                <Link href={`/samples/${piece.sample}`} className="piece-open">
                  {LOOK.openSample}
                </Link>
              </aside>
            ) : null}
          </div>
        </div>

        <div className="home-rule">
          <div className="home-wrap reads">
            <p className="reads-title">{LOOK.reads}</p>
            <ul aria-label={LOOK.reads}>
              {SOURCE_KINDS.map((kind) => (
                <li key={kind}>{LOOK.readKinds[kind]}</li>
              ))}
            </ul>
          </div>
        </div>

        <section className="home-rule" aria-labelledby="h-brief">
          <div className="home-wrap home-section">
            <h2 id="h-brief" className="home-h2">
              {BRIEF_VIEW.brief}
            </h2>
            <div className="home-window">
              <div className="home-status">
                <p>{LOOK.briefStatus}</p>
                <p data-count="competitors">
                  {counts.competitors} {ANSWER_VIEW.unit.competitors(counts.competitors)}
                </p>
                <p data-count="pages">{LOOK.pagesRead(counts.pages)}</p>
                <Link href={`/samples/${pictured.id}`} className="home-status-link">
                  {sampleById(pictured.id)!.title}
                </Link>
              </div>
              <Link href={`/samples/${pictured.id}`} className="home-shot home-shot-link">
                <Image src={homeBrief} alt={HOME.pictureAlt} sizes="(max-width: 48rem) 220vw, (max-width: 1200px) 100vw, 1144px" loading="eager" />
                <span className="home-shot-open">{LOOK.openSample}</span>
              </Link>
            </div>
          </div>
        </section>

        <section className="home-rule" aria-labelledby="h-catches">
          <div className="home-wrap home-section">
            <div className="home-catches">
              <div>
                <p className="home-label">{LOOK.catches}</p>
                <h2 id="h-catches" className="home-h2">
                  {FRAME.sourceTitle}
                </h2>
              </div>
              <p className="home-text">{FRAME.sourceNote}</p>
            </div>
            <div className="home-cells">
              {price ? (
                <div className="home-cell" data-cell="price">
                  <p className="home-label">{LOOK.priceLabel}</p>
                  <h3>
                    <Link href={`/samples/${price.sample}#${claimAnchor(price.claimId)}`}>{LOOK.priceTitle(price.competitor)}</Link>
                  </h3>
                  <dl className="home-ui">
                    <div>
                      <dt>{LOOK.before}</dt>
                      <dd>{price.prices.from}</dd>
                    </div>
                    <div>
                      <dt>{LOOK.after}</dt>
                      <dd>{price.prices.to}</dd>
                    </div>
                    <div>
                      <dt>{LOOK.source}</dt>
                      <dd>
                        {price.page}. {REPORT_VIEW.readOn(dateInWords(price.capturedAt))}
                      </dd>
                    </div>
                  </dl>
                  <blockquote className="home-quote">{price.quote}</blockquote>
                </div>
              ) : null}
              {offer ? (
                <div className="home-cell" data-cell="offer">
                  <p className="home-label">{LOOK.offerLabel}</p>
                  <h3>
                    <Link href={`/samples/${offer.sample}#section-sources`}>{offer.what}</Link>
                  </h3>
                  <div className="home-ui">
                    <p>{offer.reason}</p>
                    <p className="home-note">{LOOK.offerNote}</p>
                  </div>
                </div>
              ) : null}
              {label ? (
                <div className="home-cell" data-cell="label">
                  <p className="home-label">{LOOK.honestLabel}</p>
                  <h3>{LOOK.honestTitle}</h3>
                  <div className="home-ui">
                    <p>
                      <Link href={`/samples/${label.sample}#section-market`} className="underline underline-offset-2">
                        {label.competitor}
                      </Link>
                    </p>
                    <p className="home-badge">{label.label}</p>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section className="home-rule home-last" aria-labelledby="h-ready">
          <div className="home-wrap">
            <p className="home-label">{LOOK.readyEyebrow}</p>
            <h2 id="h-ready" className="home-h2">
              {LOOK.readyTitle}
            </h2>
            <LastCall />
          </div>
        </section>

        <div className="home-rule">
          <div className="home-wrap home-section home-access-card">
            <AccessCard />
            <p>
              <Link href="/plans" className={link}>
                {HOME.plans}
              </Link>
            </p>
          </div>
        </div>
      </main>

      <div className="home-rule">
        <footer className="home-wrap home-footer">
          <SiteFooterLine />
          <ThemeSwitch />
        </footer>
      </div>
    </div>
  );
}
