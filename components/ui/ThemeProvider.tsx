"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type Theme = "classic" | "midnight" | "walnut" | "slate";

export const THEMES: { id: Theme; label: string; dot: string }[] = [
  { id: "classic", label: "Classic", dot: "#81b64c" },
  { id: "midnight", label: "Midnight", dot: "#58a6ff" },
  { id: "walnut", label: "Walnut", dot: "#c9813c" },
  { id: "slate", label: "Slate", dot: "#a78bfa" },
];

const ThemeCtx = createContext<{
  theme: Theme;
  setTheme: (t: Theme) => void;
}>({ theme: "classic", setTheme: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("classic");

  useEffect(() => {
    const saved = (localStorage.getItem("cs-theme") as Theme) || "classic";
    setThemeState(saved);
    document.documentElement.setAttribute("data-theme", saved);
  }, []);

  function setTheme(t: Theme) {
    setThemeState(t);
    localStorage.setItem("cs-theme", t);
    document.documentElement.setAttribute("data-theme", t);
  }

  return (
    <ThemeCtx.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeCtx.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeCtx);
}
