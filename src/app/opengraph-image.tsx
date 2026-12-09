import { ImageResponse } from "next/og";
import { SHARE_IMAGE } from "./share";
import { HOME, HOME_LOOK, UI } from "./wording";

// The picture that a chat or a social site shows when the address is pasted (RR-29). It is made when the site is built, from the home page's own approved words, in the "Operator" colours: black with amber. It reads no data and calls nothing.

export const alt = SHARE_IMAGE.alt;
export const size = { width: SHARE_IMAGE.width, height: SHARE_IMAGE.height };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#050403", color: "#f3ede6", padding: "64px 72px", border: "2px solid #3b2a1c" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="56" height="56" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="9" fill="#c2410c" />
            <circle cx="16" cy="16" r="9" fill="none" stroke="#ffffff" strokeWidth="2" />
            <circle cx="16" cy="16" r="3" fill="#ffffff" />
            <path d="M16 16 25 9" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 700, letterSpacing: 1 }}>{UI.title}</div>
          <div style={{ display: "flex", marginLeft: 12, fontSize: 24, color: "#fdba74", textTransform: "uppercase", letterSpacing: 4 }}>{HOME_LOOK.eyebrow}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.08, maxWidth: 1000 }}>{HOME.headline}</div>
          <div style={{ display: "flex", fontSize: 30, lineHeight: 1.35, color: "#aba6a1", maxWidth: 980 }}>{HOME.lead}</div>
        </div>
      </div>
    ),
    size,
  );
}
