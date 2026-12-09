import Link from "next/link";
import type { Blip } from "@/lib/home/facts";
import { claimAnchor } from "./run/[id]/Brief";
import { HOME_LOOK as WORDS } from "./wording";

// The radar of the home page (RR-19, part C2): dotted rings, a crosshair, a sweep that turns once every 8 seconds, and a blip for each change that src/lib/home/facts.ts found in a
// saved sample. The drawing says nothing by itself, so it is hidden from a screen reader; the blips are a list of links. The motion is in globals.css and stops for a visitor who
// asks for less.

const RINGS = [
  { r: 60, opacity: 0.75, gap: 4 },
  { r: 110, opacity: 0.6, gap: 4 },
  { r: 160, opacity: 0.5, gap: 5 },
  { r: 210, opacity: 0.42, gap: 6 },
  { r: 250, opacity: 0.34, gap: 7 },
];

/** Where a blip and its words stand, in a square of 520: the places of the mockup. The words hang from the nearer side, so that they stay inside on a narrow screen. */
const SPOTS: { x: number; y: number; words: React.CSSProperties }[] = [
  { x: 352, y: 150, words: { right: 0, top: "32%" } },
  { x: 160, y: 330, words: { left: 0, top: "67%" } },
  { x: 330, y: 372, words: { right: "4%", top: "76%" } },
];

const href = (blip: Blip) => `/samples/${blip.sample}#${claimAnchor(blip.claimId)}`;

const says = (blip: Blip) =>
  blip.kind === "price" ? (blip.prices ? WORDS.blip.price(blip.prices.from, blip.prices.to) : WORDS.blip.priceChanged) : WORDS.blip[blip.kind];

export function Radar({ blips }: { blips: readonly Blip[] }) {
  const shown = blips.slice(0, SPOTS.length);
  return (
    <div className="radar">
      <svg viewBox="0 0 520 520" aria-hidden="true" fill="none">
        <defs>
          <radialGradient id="radar-light" cx="260" cy="260" r="250" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fb923c" stopOpacity="0.35" />
            <stop offset="1" stopColor="#fb923c" stopOpacity="0" />
          </radialGradient>
        </defs>
        {RINGS.map((ring) => (
          <circle key={ring.r} cx="260" cy="260" r={ring.r} stroke="#fdba74" strokeOpacity={ring.opacity} strokeWidth="1.4" strokeDasharray={`2 ${ring.gap}`} />
        ))}
        <path d="M260 0V520M0 260H520" stroke="#ffffff" strokeOpacity="0.08" />
        <g className="radar-sweep">
          <path d="M260 260 L260 10 A250 250 0 0 1 437 83 Z" fill="url(#radar-light)" />
          <path d="M260 260 L260 10" stroke="#fdba74" strokeWidth="1.5" />
        </g>
        {shown.map((blip, i) => (
          <g key={blip.sample}>
            <circle className="radar-blip" cx={SPOTS[i].x} cy={SPOTS[i].y} r="5" fill="#fb923c" style={{ transformOrigin: `${SPOTS[i].x}px ${SPOTS[i].y}px`, animationDelay: `${i * 0.8}s` }} />
            <circle cx={SPOTS[i].x} cy={SPOTS[i].y} r="14" stroke="#fb923c" strokeOpacity="0.35" />
          </g>
        ))}
        <circle cx="260" cy="260" r="4" fill="#fdba74" />
      </svg>
      {/* The dot is a way in for a pointer. The keyboard and a screen reader have the named link beside it, once. */}
      {shown.map((blip, i) => (
        <Link key={blip.sample} href={href(blip)} className="radar-dot" tabIndex={-1} aria-hidden="true" data-dot={blip.sample} style={{ left: `${(SPOTS[i].x / 520) * 100}%`, top: `${(SPOTS[i].y / 520) * 100}%` }} />
      ))}
      <ul aria-label={WORDS.radar}>
        {shown.map((blip, i) => (
          <li key={blip.sample} style={SPOTS[i].words} data-blip={blip.sample} data-kind={blip.kind}>
            <Link href={href(blip)}>
              <span className="radar-name">{blip.competitor}</span>
              <span className="radar-says">{says(blip)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
