// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  THEME_STORAGE_KEY,
  applyTheme,
  getStoredTheme,
  subscribeSystemTheme,
} from "@/lib/theme";

describe("theme dark-mode system preference", () => {
  const storage = new Map<string, string>();
  let darkMatches = false;
  let changeListeners: Array<(e: MediaQueryListEvent) => void> = [];

  beforeEach(() => {
    storage.clear();
    darkMatches = false;
    changeListeners = [];
    delete document.documentElement.dataset.theme;

    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, val: string) => storage.set(key, val),
        removeItem: (key: string) => storage.delete(key),
        clear: () => storage.clear(),
      },
    });

    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === "(prefers-color-scheme: dark)" ? darkMatches : false,
        media: query,
        addEventListener: (
          _event: string,
          cb: (e: MediaQueryListEvent) => void
        ) => {
          changeListeners.push(cb);
        },
        removeEventListener: (
          _event: string,
          cb: (e: MediaQueryListEvent) => void
        ) => {
          changeListeners = changeListeners.filter((fn) => fn !== cb);
        },
      })),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("defaults to dark when OS prefers-color-scheme: dark and no theme is saved", () => {
    darkMatches = true;
    expect(getStoredTheme()).toBe("dark");
  });

  it("respects an explicit user theme even when OS prefers dark", () => {
    darkMatches = true;
    storage.set(THEME_STORAGE_KEY, "violet");
    expect(getStoredTheme()).toBe("violet");
  });

  it("updates document data-theme on OS color-scheme change when no manual preference is saved", () => {
    const unsubscribe = subscribeSystemTheme();
    expect(changeListeners).toHaveLength(1);

    changeListeners[0]({ matches: true } as MediaQueryListEvent);
    expect(document.documentElement.dataset.theme).toBe("dark");

    // Once the user picks an explicit theme, OS changes no longer override it
    applyTheme("ocean");
    changeListeners[0]({ matches: true } as MediaQueryListEvent);
    expect(document.documentElement.dataset.theme).toBe("ocean");

    unsubscribe();
    expect(changeListeners).toHaveLength(0);
  });
});
