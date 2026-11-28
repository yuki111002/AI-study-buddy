export const THEME_STORAGE_KEY = "studybuddy_theme";

export const THEMES = [
  { id: "violet", label: "Violet", swatch: "#7c3aed" },
  { id: "ocean", label: "Ocean", swatch: "#1d4ed8" },
  { id: "emerald", label: "Emerald", swatch: "#047857" },
  { id: "dark", label: "Dark", swatch: "#0f172a" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export function isValidTheme(value: unknown): value is ThemeId {
  return THEMES.some((t) => t.id === value);
}

export function getStoredTheme(): ThemeId {
  if (typeof window === "undefined") return "violet";
  try {
    const saved = window.localStorage?.getItem(THEME_STORAGE_KEY);
    return isValidTheme(saved) ? saved : "violet";
  } catch {
    return "violet";
  }
}

export function applyTheme(theme: ThemeId): void {
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.add("theme-changing");
    root.dataset.theme = theme;
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          root.classList.remove("theme-changing");
        });
      });
    } else {
      root.classList.remove("theme-changing");
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage?.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors (private browsing / restricted storage)
    }
  }
}
