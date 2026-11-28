"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Settings,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  THEMES,
  applyTheme,
  getStoredTheme,
  type ThemeId,
} from "@/lib/theme";

export function AppNav({
  userName,
  userEmail,
}: {
  userName?: string;
  userEmail?: string;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeId>("violet");
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const saved = getStoredTheme();
    setTheme(saved);
    document.documentElement.dataset.theme = saved;
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    function handleMouseDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  function handleSelectTheme(next: ThemeId) {
    setTheme(next);
    applyTheme(next);
  }

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setMenuOpen(false);
      router.push("/auth");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-2 px-3.5 py-3 sm:gap-5 sm:px-8 sm:py-4 lg:px-12">
        <Link
          href="/dashboard"
          className="inline-flex min-w-0 shrink-0 items-center gap-2 whitespace-nowrap text-base font-bold text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2.5 sm:text-lg"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary sm:h-9 sm:w-9">
            <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </span>
          <span>StudyBuddy</span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="flex shrink-0 items-center gap-2 sm:gap-5"
        >
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 min-w-10 shrink-0 items-center justify-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3.5"
          >
            <LayoutDashboard className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Dashboard</span>
          </Link>

          <Link
            href="/create"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary shadow-sm transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
          >
            <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Quiz</span>
          </Link>

          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Settings"
              aria-haspopup="true"
              aria-expanded={menuOpen}
              className="inline-flex min-h-11 min-w-10 shrink-0 touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-card px-2.5 py-2 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer sm:px-3.5"
            >
              <Settings className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            {menuOpen && (
              <div
                aria-label="Settings menu"
                className="absolute right-0 z-50 mt-2.5 w-72 max-w-[calc(100vw-1.75rem)] rounded-2xl border border-border bg-card p-4 shadow-xl"
              >
                <div className="border-b border-border pb-3">
                  <p className="truncate text-sm font-bold text-foreground">
                    {userName || "StudyBuddy Account"}
                  </p>
                  {userEmail && (
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {userEmail}
                    </p>
                  )}
                </div>

                <div className="py-3.5">
                  <p className="mb-2.5 text-xs font-bold tracking-wide text-muted-foreground uppercase">
                    Color Scheme
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {THEMES.map((item) => {
                      const active = theme === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleSelectTheme(item.id)}
                          className={`flex min-h-11 touch-manipulation items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer ${
                            active
                              ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary/30"
                              : "border-border bg-background text-foreground hover:bg-muted"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                              style={{ backgroundColor: item.swatch }}
                              aria-hidden="true"
                            />
                            <span>{item.label}</span>
                          </span>
                          {active && (
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={signingOut}
                    className="flex min-h-11 w-full touch-manipulation items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-destructive transition hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{signingOut ? "Signing out..." : "Sign out"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
