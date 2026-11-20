/**
 * Persistent Sakura Daylight / Midnight theme state hook synchronizing CSS variables
 * via the root `data-sakura-theme` attribute.
 */

import { useCallback, useEffect, useState } from "react";

export type SakuraThemeMode = "sakura-day" | "sakura-night";

const THEME_STORAGE_KEY = "winch_sakura_theme";

function readInitialTheme(): SakuraThemeMode {
  if (typeof window === "undefined") return "sakura-day";
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  return saved === "sakura-night" ? "sakura-night" : "sakura-day";
}

/**
 * Manage Sakura theme polarity (`sakura-day` porcelain default vs `sakura-night` plum dark).
 */
export function useSakuraTheme() {
  const [theme, setTheme] = useState<SakuraThemeMode>(readInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute("data-sakura-theme", theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "sakura-day" ? "sakura-night" : "sakura-day"));
  }, []);

  return {
    theme,
    isNight: theme === "sakura-night",
    setTheme,
    toggleTheme,
  };
}
