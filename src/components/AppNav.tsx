"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, PlusCircle, Settings } from "lucide-react";
import { useEffect, type MouseEvent } from "react";
import { getStoredTheme, subscribeSystemTheme } from "@/lib/theme";

export function AppNav({
  userName: _userName,
  userEmail: _userEmail,
  onNavigate,
}: {
  userName?: string;
  userEmail?: string;
  onNavigate?: (href: string, event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const pathname = usePathname() ?? "";

  useEffect(() => {
    document.documentElement.dataset.theme = getStoredTheme();
    return subscribeSystemTheme();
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

  const isDashboard = pathname === "/dashboard";
  const isCreate = pathname === "/create";
  const isSettings = pathname === "/settings";

  return (
    <header className="app-nav-header sticky top-3 z-30 mx-auto mt-3 flex w-[calc(100%-1.5rem)] max-w-[1600px] items-center justify-between gap-2 rounded-2xl border border-border bg-card/95 px-3.5 py-2.5 shadow-sm backdrop-blur-md sm:top-4 sm:mt-4 sm:w-[calc(100%-3rem)] sm:gap-4 sm:px-6">
      <Link
        href="/dashboard"
        onClick={handleLinkClick("/dashboard")}
        className="inline-flex min-h-11 min-w-0 items-center gap-2 text-[0.9375rem] leading-none font-semibold tracking-normal text-foreground transition-colors duration-150 ease-out hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <img
          src="/StudyBuddy-logo.jpg"
          alt=""
          aria-hidden="true"
          width={28}
          height={28}
          className="w-7 h-7 shrink-0 rounded-lg object-cover"
        />
        <span className="truncate">StudyBuddy</span>
      </Link>

      <nav
        aria-label="Main navigation"
        className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2.5"
      >
        <Link
          href="/dashboard"
          aria-label="Dashboard"
          aria-current={isDashboard ? "page" : undefined}
          onClick={handleLinkClick("/dashboard")}
          className={`inline-flex min-h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-2.5 py-2 text-sm transition-all duration-150 ease-out hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3.5 ${
            isDashboard
              ? "border-primary/45 bg-primary/10 font-semibold text-primary shadow-xs"
              : "border-border bg-muted/75 font-medium text-foreground hover:border-primary/40 hover:bg-muted"
          }`}
        >
          <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Dashboard</span>
        </Link>

        <Link
          href="/create"
          aria-label="New Quiz"
          aria-current={isCreate ? "page" : undefined}
          onClick={handleLinkClick("/create")}
          className={`inline-flex min-h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-2.5 py-2 text-sm font-semibold shadow-xs transition-all duration-150 ease-out hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3.5 ${
            isCreate
              ? "border-primary/45 bg-primary/10 text-primary ring-1 ring-primary/30"
              : "border-primary bg-primary text-on-primary hover:bg-secondary"
          }`}
        >
          <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">New Quiz</span>
        </Link>

        <Link
          href="/settings"
          aria-label="Settings"
          aria-current={isSettings ? "page" : undefined}
          onClick={handleLinkClick("/settings")}
          className={`inline-flex min-h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-2.5 py-2 text-sm transition-all duration-150 ease-out hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3.5 ${
            isSettings
              ? "border-primary/45 bg-primary/10 font-semibold text-primary shadow-xs"
              : "border-border bg-muted/75 font-medium text-foreground hover:border-primary/40 hover:bg-muted"
          }`}
        >
          <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Settings</span>
        </Link>
      </nav>
    </header>
  );
}
