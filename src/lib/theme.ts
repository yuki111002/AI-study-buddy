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

function getExplicitStoredTheme(): ThemeId | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage?.getItem(THEME_STORAGE_KEY);
    return isValidTheme(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function getSystemPreferredTheme(): ThemeId {
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)")?.matches
  ) {
    return "dark";
  }
  return "violet";
}

export function getStoredTheme(): ThemeId {
  if (typeof window === "undefined") return "violet";
  return getExplicitStoredTheme() ?? getSystemPreferredTheme();
}

export function subscribeSystemTheme(
  onThemeChange?: (theme: ThemeId) => void
): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => {};
  }

  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  if (!mq) return () => {};
  const handleChange = (event: MediaQueryListEvent) => {
    if (getExplicitStoredTheme() !== null) return;
    const next: ThemeId = event.matches ? "dark" : "violet";
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next;
    }
    onThemeChange?.(next);
  };

  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }
  return () => {};
}

export function applyTheme(theme: ThemeId): void {
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.add("theme-changing");
    root.dataset.theme = theme;
    if (
      typeof window !== "undefined" &&
      typeof window.requestAnimationFrame === "function"
    ) {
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
