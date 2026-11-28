"use client";

import Link from "next/link";
import { LayoutDashboard, PlusCircle, Settings } from "lucide-react";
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
    <header className="sticky top-0 z-30 w-full border-b border-border bg-card/95 backdrop-blur-xs">
      <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-10">
        <Link
          href="/dashboard"
          onClick={handleLinkClick("/dashboard")}
          className="inline-flex min-h-11 min-w-0 items-center text-[15px] leading-none font-semibold tracking-normal text-foreground transition-colors duration-150 ease-out hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <span className="truncate">StudyBuddy</span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3"
        >
          <Link
            href="/dashboard"
            onClick={handleLinkClick("/dashboard")}
            className="hidden min-h-11 shrink-0 items-center gap-2 rounded-[8px] px-3 py-2 text-sm font-medium text-muted-foreground transition duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:inline-flex"
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Dashboard</span>
          </Link>

          <Link
            href="/create"
            onClick={handleLinkClick("/create")}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-primary px-3 py-2 text-xs font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2 sm:px-3.5 sm:text-sm"
          >
            <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Quiz</span>
          </Link>

          <Link
            href="/settings"
            aria-label="Settings"
            onClick={handleLinkClick("/settings")}
            className="inline-flex min-h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-[8px] border border-border bg-background px-2.5 py-2 text-sm font-medium text-foreground transition duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3"
          >
            <Settings className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="hidden sm:inline">Settings</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
