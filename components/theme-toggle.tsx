"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggleTheme() {
    const root = document.documentElement;
    const theme = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = theme;
    try { localStorage.setItem("saseo-theme", theme); } catch { /* Session only. */ }
  }

  return (
    <button type="button" onClick={toggleTheme} aria-label="Toggle light and dark mode" title="Toggle light and dark mode"
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-stone-700/80 bg-stone-950/70 text-stone-100 transition-colors hover:border-emerald-300/45 hover:text-emerald-200">
      <Sun className="theme-sun h-4 w-4" />
      <Moon className="theme-moon h-4 w-4" />
    </button>
  );
}
