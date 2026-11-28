"use client";

import Link from "next/link";
import { BookOpen, LayoutDashboard, PlusCircle, Settings } from "lucide-react";
import { useEffect, type MouseEvent } from "react";
import { getStoredTheme } from "@/lib/theme";

export function AppNav({
  userName: _userName,
  userEmail: _userEmail,
  onNavigate,
}: {
  userName?: string;
  userEmail?: string;
  onNavigate?: (href: string, event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  useEffect(() => {
    document.documentElement.dataset.theme = getStoredTheme();
  }, []);

  function handleLinkClick(href: string) {
    return (event: MouseEvent<HTMLAnchorElement>) => {
      if (
        !onNavigate ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }
      onNavigate(href, event);
    };
  }

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border bg-card/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-2 px-4 py-3 sm:gap-5 sm:px-6 sm:py-3.5 lg:px-10">
        <Link
          href="/dashboard"
          onClick={handleLinkClick("/dashboard")}
          className="inline-flex min-w-0 items-center gap-2 text-base font-bold tracking-tight text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2.5 sm:text-lg"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary sm:h-9 sm:w-9">
            <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </span>
          <span className="truncate">StudyBuddy</span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-4 lg:gap-5"
        >
          <Link
            href="/dashboard"
            onClick={handleLinkClick("/dashboard")}
            className="hidden min-h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold text-foreground transition-all duration-200 hover:bg-muted active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:inline-flex"
          >
            <LayoutDashboard className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Dashboard</span>
          </Link>

          <Link
            href="/create"
            onClick={handleLinkClick("/create")}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary shadow-sm transition-all duration-200 hover:bg-secondary active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
          >
            <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Quiz</span>
          </Link>

          <Link
            href="/settings"
            aria-label="Settings"
            onClick={handleLinkClick("/settings")}
            className="inline-flex min-h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-card px-2.5 py-2 text-sm font-semibold text-foreground transition-all duration-200 hover:bg-muted active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3.5"
          >
            <Settings className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="hidden sm:inline">Settings</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
