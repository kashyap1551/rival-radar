import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import homeBrief from "../../public/home-brief.png";
import { dateInWords } from "@/lib/facts/words";
import { blipsOf, briefCountsOf, labelCellOf, offerCellOf, PICTURE_SAMPLE, priceCellOf } from "@/lib/home/facts";
import { savedSamples } from "@/lib/home/samples";
import { SOURCE_KINDS } from "@/lib/report/sourceKinds";
import { sampleById } from "@/lib/samples/list";
import { AccessCard, HeroActions, LastCall, StartLink } from "./HomeActions";
import { Mark } from "./icons";
import { Radar } from "./Radar";
import { claimAnchor } from "./run/[id]/Brief";
import { share } from "./share";
import { link } from "./styles";
import { ANSWER_VIEW, BRIEF_VIEW, FRAME, HOME, HOME_LOOK as LOOK, REPORT_VIEW, UI } from "./wording";

// RR-29: the home page shares under the site's own name, and says where its own address is.
export const metadata: Metadata = share(UI.title, "/");

// The home page (RR-06, part D3; RR-16, part B.4; the "Operator" look, RR-19, part C2): a radar beside what the product does, what it reads, a picture of a sample brief, what the
// checks catch, and a place for the access code of a full report. The headline, the lead, the buttons and their help are approved by the reviewer (2026-12-07, RR-06 approved in
// RR-07). The page is dark whatever the visitor's setting. Every blip, cell and count is read by code from the saved samples (src/lib/home/facts.ts) when the site is built.
// The picture is made from a saved sample by scripts/heroPicture.ts. It is imported, so that its address changes when it is made again and no cache can serve the one before it.
export default function Home() {
  const saved = savedSamples();
  const pictured = saved.find((s) => s.id === PICTURE_SAMPLE)!;
  const counts = briefCountsOf(pictured.report);
  const price = priceCellOf(saved);
  const offer = offerCellOf(saved);
  const label = labelCellOf(saved);

  return (
    <div className="home" data-theme="dark">
      <div className="op-frame">
        <div className="op-row">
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
              {HOME.fullTitle}
            </a>
            <StartLink />
          </header>
        </div>

        <main>
          <div className="op-row hero">
            <div className="hero-text">
              <p className="op-eyebrow op-in">{LOOK.eyebrow}</p>
              <h1 className="home-title op-in op-in-2">{HOME.headline}</h1>
              <p className="home-lead op-in op-in-3">{HOME.lead}</p>
              <HeroActions />
            </div>
            <div className="hero-radar">
              <Radar blips={blipsOf(saved)} />
            </div>
          </div>

          <div className="op-row reads">
            <p className="reads-title">{LOOK.reads}</p>
            <ul aria-label={LOOK.reads}>
              {SOURCE_KINDS.map((kind) => (
                <li key={kind}>{LOOK.readKinds[kind]}</li>
              ))}
            </ul>
          </div>

          <section className="op-row op-pad" aria-labelledby="h-brief">
            <h2 id="h-brief" className="op-eyebrow">
              {BRIEF_VIEW.brief}
            </h2>
            <div className="op-window">
              <div className="op-status">
                <span className="op-light" aria-hidden="true" />
                <p>{LOOK.briefStatus}</p>
                <p data-count="competitors">
                  {counts.competitors} {ANSWER_VIEW.unit.competitors(counts.competitors)}
                </p>
                <p data-count="pages">{LOOK.pagesRead(counts.pages)}</p>
                <Link href={`/samples/${pictured.id}`} className="op-status-link">
                  {sampleById(pictured.id)!.title}
                </Link>
              </div>
              <Link href={`/samples/${pictured.id}`} className="op-shot op-shot-link">
                <Image src={homeBrief} alt={HOME.pictureAlt} sizes="(max-width: 48rem) 220vw, (max-width: 1200px) 100vw, 1144px" loading="eager" />
                <span className="op-shot-open">{LOOK.openSample}</span>
              </Link>
            </div>
          </section>

          <section className="op-row op-pad op-catches" aria-labelledby="h-catches">
            <div>
              <p className="op-eyebrow">{LOOK.catches}</p>
              <h2 id="h-catches" className="op-heading">
                {FRAME.sourceTitle}
              </h2>
            </div>
            <p className="op-text">{FRAME.sourceNote}</p>
          </section>

          <div className="op-row op-cells">
            {price ? (
              <div className="op-cell" data-cell="price">
                <p className="op-label">{LOOK.priceLabel}</p>
                <h3>
                  <Link href={`/samples/${price.sample}#${claimAnchor(price.claimId)}`}>{LOOK.priceTitle(price.competitor)}</Link>
                </h3>
                <dl className="op-ui">
                  <div>
                    <dt>{LOOK.before}</dt>
                    <dd>{price.prices.from}</dd>
                  </div>
                  <div>
                    <dt>{LOOK.after}</dt>
                    <dd className="op-amber">{price.prices.to}</dd>
                  </div>
                  <div>
                    <dt>{LOOK.source}</dt>
                    <dd>
                      {price.page}. {REPORT_VIEW.readOn(dateInWords(price.capturedAt))}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : null}
            {offer ? (
              <div className="op-cell" data-cell="offer">
                <p className="op-label">{LOOK.offerLabel}</p>
                <h3>
                  <Link href={`/samples/${offer.sample}#section-sources`}>{offer.what}</Link>
                </h3>
                <div className="op-ui">
                  <p>{offer.reason}</p>
                  <p className="op-note">{LOOK.offerNote}</p>
                </div>
              </div>
            ) : null}
            {label ? (
              <div className="op-cell" data-cell="label">
                <p className="op-label">{LOOK.honestLabel}</p>
                <h3>{LOOK.honestTitle}</h3>
                <div className="op-ui">
                  <p>
                    <Link href={`/samples/${label.sample}#section-market`} className="underline underline-offset-2">
                      {label.competitor}
                    </Link>
                  </p>
                  <p className="op-badge">{label.label}</p>
                </div>
              </div>
            ) : null}
          </div>

          <section className="op-row op-last" aria-labelledby="h-ready">
            <div className="op-sphere" aria-hidden="true" />
            <p className="op-eyebrow">{LOOK.readyEyebrow}</p>
            <h2 id="h-ready" className="op-heading">
              {LOOK.readyTitle}
            </h2>
            <LastCall />
          </section>

          <div className="op-row op-pad op-access">
            <AccessCard />
            <p>
              <Link href="/plans" className={link}>
                {HOME.plans}
              </Link>
            </p>
          </div>
        </main>

        <footer className="op-footer">{LOOK.footer}</footer>
      </div>
    </div>
  );
}
