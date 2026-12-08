import Image from "next/image";
import Link from "next/link";
import homeBrief from "../../public/home-brief.png";
import { AccessCard, HeroActions, StartLink } from "./HomeActions";
import { Mark } from "./icons";
import { link } from "./styles";
import { FRAME, HOME, UI } from "./wording";

// The home page (RR-06, part D3; the new look, RR-16, part B.4): what the product does in two sentences, a free brief, the sample reports, a picture of a sample brief, and a place for
// the access code of a full report. The words are approved by the reviewer (2026-12-07, RR-06 approved in RR-07). The page is dark whatever the visitor's setting.
// The picture is made from the saved samples by scripts/heroPicture.ts. It is imported, so that its address changes when it is made again and no cache can serve the one before it.
export default function Home() {
  return (
    <div className="home" data-theme="dark">
      <div className="hero">
        <svg className="hero-rings" viewBox="0 0 1440 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="#fb923c">
          <circle cx="720" cy="1180" r="420" strokeOpacity="0.22" />
          <circle cx="720" cy="1180" r="620" strokeOpacity="0.14" />
          <circle cx="720" cy="1180" r="820" strokeOpacity="0.09" />
        </svg>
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
        <main className="contents">
          <h1 className="home-title">{HOME.headline}</h1>
          <p className="home-lead">{HOME.lead}</p>
          <HeroActions />
          <div className="hero-picture">
            <div className="hero-frame">
              <div className="hero-window">
                <Image src={homeBrief} alt={HOME.pictureAlt} sizes="(max-width: 48rem) 220vw, (max-width: 1216px) 100vw, 1152px" priority />
              </div>
            </div>
          </div>
        </main>
      </div>
      <div className="mx-auto max-w-2xl px-4 py-16">
        <AccessCard />
        <p className="mt-8 text-center text-sm">
          <Link href="/plans" className={link}>
            {HOME.plans}
          </Link>
        </p>
      </div>
    </div>
  );
}
