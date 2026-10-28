"use client";

import { useSyncExternalStore } from "react";

// Light / dark. html[data-theme] is set by the toggle (and server-rendered from the `theme` cookie, so there's no
// flash); without it the OS preference applies (CSS light-dark() in globals.css).
export type Theme = "light" | "dark";

const media = () => window.matchMedia("(prefers-color-scheme: dark)");

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  media().addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media().removeEventListener("change", onChange);
  };
}

const current = (): Theme => (document.documentElement.dataset.theme as Theme | undefined) ?? (media().matches ? "dark" : "light");

export const useTheme = () => useSyncExternalStore(subscribe, current, () => null);

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.cookie = `theme=${theme}; path=/; max-age=31536000; samesite=lax`;
}
