"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  PlusCircle,
  Search,
  X,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { Skeleton } from "@/components/Skeleton";
import {
  fetchWithTimeout,
  getFriendlyFetchError,
} from "@/lib/fetch-with-timeout";

const ATTEMPTS_SEARCH_STORAGE_KEY = "studybuddy_attempts_search";

interface AttemptsResponse {
  user: { id: string; name: string; email: string };
  attempts: Array<{
    id: string;
    deckId: string;
    deckTitle: string;
    score: number;
    wrongCount: number;
    currentIndex: number;
    frustrationScore: number;
    peakFrustration: number;
    moodState: string;
    status: string;
    startedAt: string;
    completedAt: string | null;
  }>;
}

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export default function AttemptsPage() {
  const [data, setData] = useState<AttemptsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.sessionStorage?.getItem(ATTEMPTS_SEARCH_STORAGE_KEY) ?? "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    try {
      if (searchQuery) {
        window.sessionStorage?.setItem(ATTEMPTS_SEARCH_STORAGE_KEY, searchQuery);
      } else {
        window.sessionStorage?.removeItem(ATTEMPTS_SEARCH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [searchQuery]);

  async function loadAttempts() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithTimeout("/api/attempts", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to load quiz attempts.");
      }
      setData((await res.json()) as AttemptsResponse);
    } catch (err) {
      setError(getFriendlyFetchError(err, "Unable to load quiz attempts."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAttempts();
  }, []);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const filteredAttempts = data
    ? trimmedQuery
      ? data.attempts.filter((attempt) =>
          attempt.deckTitle.toLowerCase().includes(trimmedQuery)
        )
      : data.attempts
    : [];

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav userName={data?.user.name} userEmail={data?.user.email} />

      <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 lg:px-10">
        <div className="flex min-w-0 flex-col items-start gap-2">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[8px] px-2 py-1 text-sm font-medium text-muted-foreground transition duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            Dashboard
          </Link>
          <div className="min-w-0 space-y-1">
            <h1 className="text-balance break-words text-[1.75rem] leading-[1.15] font-medium tracking-[-0.01em] text-foreground sm:text-[2rem]">
              Quiz attempts
            </h1>
            <p className="max-w-[65ch] text-pretty text-sm leading-relaxed text-muted-foreground">
              Review finished sessions or resume any in-progress quiz.
            </p>
          </div>
        </div>

        {loading && (
          <div role="status" aria-label="Loading quiz history" className="space-y-3">
            <span className="sr-only">Loading your quiz history...</span>
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex min-h-[96px] flex-col justify-between gap-3.5 rounded-[12px] border border-border bg-card p-5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-2.5">
                  <Skeleton className="h-5 w-2/3" />
                  <div className="flex flex-wrap gap-3">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3.5 w-24" />
                  </div>
                </div>
                <Skeleton className="h-11 w-28 shrink-0" />
              </div>
            ))}
          </div>
        )}

        {error && !loading && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-destructive/30 bg-destructive/10 p-5 text-sm font-medium text-destructive"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadAttempts()}
              className="min-h-11 rounded-[8px] bg-destructive px-4 py-2 text-xs font-medium text-on-destructive transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {data && !loading && (
          <section aria-label="Quiz attempts history">
            {data.attempts.length === 0 ? (
              <div className="animate-card-enter rounded-[12px] border border-border bg-card p-8 text-center">
                <p className="text-base font-medium text-foreground">
                  No quiz attempts yet
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Start a quiz to see your score history and peak frustration.
                </p>
                <Link
                  href="/create"
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-[8px] bg-primary px-4 py-2.5 text-sm font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary active:scale-[0.97]"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  Start first quiz
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <search className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative w-full max-w-md">
                    <label htmlFor="attempts-search" className="sr-only">
                      Filter quiz attempts by topic
                    </label>
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <input
                      id="attempts-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter attempts by topic..."
                      className="min-h-11 w-full rounded-[8px] border border-border bg-card py-2 pr-12 pl-10 text-base text-foreground placeholder:text-muted-foreground/75 transition-colors duration-150 ease-out focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                    />
                    {searchQuery.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="absolute top-1/2 right-0 inline-flex h-11 w-11 -translate-y-1/2 touch-manipulation items-center justify-center rounded-[8px] text-muted-foreground transition duration-150 ease-out hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {trimmedQuery && (
                    <p
                      role="status"
                      aria-live="polite"
                      className="text-xs font-medium text-muted-foreground tabular-nums"
                    >
                      Showing {filteredAttempts.length} of {data.attempts.length}{" "}
                      {data.attempts.length === 1 ? "attempt" : "attempts"}
                    </p>
                  )}
                </search>

                {filteredAttempts.length === 0 ? (
                  <div className="animate-card-enter rounded-[12px] border border-border bg-card p-8 text-center">
                    <p className="break-words [overflow-wrap:anywhere] text-sm font-medium text-foreground">
                      No attempts match &ldquo;{searchQuery.trim()}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="mt-4 inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-[8px] border border-border bg-background px-4 py-2 text-xs font-medium text-foreground transition duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {filteredAttempts.map((attempt, idx) => {
                      const isDone = attempt.status === "completed";
                      const href = isDone
                        ? `/results/${attempt.id}`
                        : `/quiz/${attempt.id}`;
                      const dateLabel = SHORT_DATE_FORMATTER.format(
                        new Date(attempt.completedAt ?? attempt.startedAt)
                      );

                      return (
                        <li
                          key={attempt.id}
                          style={{ "--stagger-index": Math.min(idx, 5) } as CSSProperties}
                          className={`animate-list-item flex min-w-0 max-w-full flex-col justify-between gap-3.5 rounded-[12px] border border-border bg-card p-5 transition-colors duration-200 ease-out hover:border-primary/35 sm:flex-row sm:items-center ${
                            idx >= 6 ? "deferred-list-card" : ""
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <h2 className="text-base leading-snug font-medium text-foreground [overflow-wrap:anywhere]">
                              {attempt.deckTitle}
                            </h2>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                              <span>
                                {isDone
                                  ? `Score: ${attempt.score}/10`
                                  : `In progress · Q${Math.min(attempt.currentIndex + 1, 10)}/10`}
                              </span>
                              <span>
                                Peak frustration: {attempt.peakFrustration}%
                              </span>
                              <span>{dateLabel}</span>
                            </div>
                          </div>

                          <Link
                            href={href}
                            className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[8px] px-4 py-2 text-xs font-medium transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                              isDone
                                ? "border border-success-border bg-success-surface text-success hover:opacity-90"
                                : "bg-primary text-on-primary hover:bg-secondary"
                            }`}
                          >
                            {isDone ? "Review" : "Resume"}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
