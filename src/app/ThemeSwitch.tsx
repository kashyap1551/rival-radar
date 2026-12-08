"use client";

import { useSyncExternalStore } from "react";
import { THEMES, THEME_KEY, type Theme } from "./theme";
import { FRAME } from "./wording";

// The Light, Dark and System switch (RR-18, part C1), at the foot of the sidebar. What it shows is what <html> wears.

const listeners = new Set<() => void>();

const worn = (): Theme => {
  const value = document.documentElement.getAttribute("data-theme");
  return value === "light" || value === "dark" ? value : "system";
};

function wear(theme: Theme) {
  if (theme === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
  listeners.forEach((listener) => listener());
}

function choose(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // A browser that keeps nothing: the choice lasts until the page is closed.
  }
  wear(theme);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab of the site that changes it.
  const elsewhere = (event: StorageEvent) => {
    if (event.key === THEME_KEY) wear(event.newValue === "light" || event.newValue === "dark" ? event.newValue : "system");
  };
  window.addEventListener("storage", elsewhere);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", elsewhere);
  };
}

export function ThemeSwitch() {
  const theme = useSyncExternalStore(subscribe, worn, () => "system" as const);
  return (
    <div role="group" aria-label={FRAME.theme} className="theme-switch">
      {THEMES.map((value) => (
        <button key={value} type="button" aria-pressed={theme === value} onClick={() => choose(value)}>
          {FRAME.themes[value]}
        </button>
      ))}
    </div>
  );
}
