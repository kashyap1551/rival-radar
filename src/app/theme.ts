// Light, dark or the system's setting (RR-18, part C1), as the other products of the family have it. The choice is kept in this browser only and is worn by <html> as data-theme; with
// no choice there is none, and the colours follow the system (globals.css). Paper is always light.

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_KEY = "rr-theme";

/** Run in <head>, before the first paint, so that a page is never shown in the other colours first. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;
