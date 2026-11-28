"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { Skeleton } from "@/components/Skeleton";

interface DashboardData {
  user: { id: string; name: string; email: string };
  stats: {
    quizzesCompleted: number;
    averageScore: number;
    peakFrustrationSurvived: number;
  };
  decks: Array<{
    id: string;
    title: string;
    questionCount: number;
    attemptCount: number;
    hasSourceText: boolean;
    activeSession?: { id: string; currentIndex: number } | null;
    createdAt: string;
  }>;
  recentSessions: Array<{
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

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<{
    deckId: string;
    type: "retake" | "regenerate";
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleDeckAction(
    deckId: string,
    type: "retake" | "regenerate"
  ) {
    if (busyAction) return;
    setBusyAction({ deckId, type });
    setActionError(null);
    try {
      const res = await fetch(
        `/api/decks/${encodeURIComponent(deckId)}/${type}`,
        { method: "POST" }
      );
      const body = (await res.json().catch(() => ({}))) as {
        sessionId?: string;
        error?: string;
      };
      if (!res.ok || !body.sessionId) {
        throw new Error(
          body.error ??
            (type === "retake"
              ? "Could not start retake session."
              : "Could not generate new questions.")
        );
      }
      router.push(`/quiz/${body.sessionId}`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Action failed. Please try again."
      );
      setBusyAction(null);
    }
  }

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to load dashboard.");
      }
      setData((await res.json()) as DashboardData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav userName={data?.user.name} userEmail={data?.user.email} />

      <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 pt-6 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 lg:px-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-balance break-words text-[28px] leading-[1.15] font-medium tracking-[-0.01em] text-foreground sm:text-[32px]">
            Study dashboard
          </h1>
          {data?.user.name && (
            <span className="text-sm font-normal text-muted-foreground">
              {data.user.name}
            </span>
          )}
        </div>

        {loading && (
          <div role="status" aria-label="Loading dashboard" className="space-y-6">
            <span className="sr-only">Loading your study stats...</span>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="min-h-[104px] rounded-[12px] border border-border bg-card p-5"
                >
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="mt-3 h-8 w-20" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {[0, 1].map((col) => (
                <div
                  key={col}
                  className="rounded-[12px] border border-border bg-card p-5"
                >
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <Skeleton className="h-5 w-44" />
                    <Skeleton className="h-11 w-20" />
                  </div>
                  <div className="space-y-3">
                    {[0, 1, 2].map((row) => (
                      <div
                        key={row}
                        className="flex min-h-[78px] items-center justify-between gap-3 rounded-[8px] border border-border bg-background p-4"
                      >
                        <div className="min-w-0 flex-1 space-y-2">
                          <Skeleton className="h-4 w-3/4" />
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                        <Skeleton className="h-11 w-24 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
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
              onClick={() => void loadDashboard()}
              className="min-h-11 rounded-[8px] bg-destructive px-4 py-2 text-xs font-medium text-on-destructive transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {data && !loading && (
          <>
            {/* Stats Row */}
            <section
              aria-label="Study statistics"
              className="grid grid-cols-1 gap-4 sm:grid-cols-3"
            >
              <div
                style={{ "--stagger-index": 0 } as CSSProperties}
                className="animate-list-item min-h-[104px] min-w-0 rounded-[12px] border border-border bg-card p-5"
              >
                <span className="text-sm font-normal text-muted-foreground">
                  Quizzes completed
                </span>
                <p className="mt-2 text-[28px] leading-none font-medium text-foreground tabular-nums sm:text-[32px]">
                  {data.stats.quizzesCompleted}
                </p>
              </div>

              <div
                style={{ "--stagger-index": 1 } as CSSProperties}
                className="animate-list-item min-h-[104px] min-w-0 rounded-[12px] border border-border bg-card p-5"
              >
                <span className="text-sm font-normal text-muted-foreground">
                  Average score
                </span>
                <p className="mt-2 text-[28px] leading-none font-medium text-foreground tabular-nums sm:text-[32px]">
                  {data.stats.averageScore}%
                </p>
              </div>

              <div
                style={{ "--stagger-index": 2 } as CSSProperties}
                className="animate-list-item min-h-[104px] min-w-0 rounded-[12px] border border-border bg-card p-5"
              >
                <span className="text-sm font-normal text-muted-foreground">
                  Peak frustration survived
                </span>
                <p className="mt-2 text-[28px] leading-none font-medium text-foreground tabular-nums sm:text-[32px]">
                  {data.stats.peakFrustrationSurvived}%
                </p>
              </div>
            </section>

            {/* Saved Decks & Recent Attempts */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="animate-card-enter min-w-0 max-w-full rounded-[12px] border border-border bg-card p-4 sm:p-5">
                <div className="mb-4 flex min-w-0 items-center justify-between gap-2">
                  <h2 className="min-w-0 flex-1 truncate text-base font-semibold tracking-[-0.01em] text-foreground sm:text-lg">
                    Saved study decks
                  </h2>
                  <Link
                    href="/decks"
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] px-3 py-2 text-xs font-medium text-primary transition duration-150 ease-out hover:bg-primary/10 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                  >
                    See more
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                </div>

                {actionError && (
                  <div
                    role="alert"
                    className="animate-bubble-in mb-3 break-words [overflow-wrap:anywhere] rounded-[8px] border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive"
                  >
                    {actionError}
                  </div>
                )}

                {busyAction?.type === "regenerate" && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="animate-bubble-in mb-3 flex items-center gap-2 rounded-[8px] border border-primary/20 bg-primary/5 px-3 py-2.5 text-xs font-medium text-primary"
                  >
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>
                      Generating 10 fresh questions from your saved notes (usually 30–60s)...
                    </span>
                  </div>
                )}

                {data.decks.length === 0 ? (
                  <div className="rounded-[8px] border border-border bg-background p-6 text-center">
                    <p className="text-sm font-medium text-foreground">
                      No study decks yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Paste your notes or upload a PDF to build your first 10-question deck.
                    </p>
                    <Link
                      href="/create"
                      className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-[8px] bg-primary px-4 py-2 text-xs font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary active:scale-[0.97]"
                    >
                      Create deck
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {data.decks.slice(0, 3).map((deck, idx) => {
                      const isRetaking =
                        busyAction?.deckId === deck.id &&
                        busyAction.type === "retake";
                      const isRegenerating =
                        busyAction?.deckId === deck.id &&
                        busyAction.type === "regenerate";
                      return (
                        <li
                          key={deck.id}
                          style={{ "--stagger-index": idx } as CSSProperties}
                          className="animate-list-item flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3 rounded-[8px] border border-border bg-background p-4 transition-colors duration-200 ease-out hover:border-primary/35 sm:gap-4"
                        >
                          <div className="min-w-0 flex-1 basis-40 sm:basis-56">
                            <p className="leading-snug font-medium text-foreground [overflow-wrap:anywhere]">
                              {deck.title}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                              <span>{deck.questionCount} questions</span>
                              <span>
                                {deck.attemptCount}{" "}
                                {deck.attemptCount === 1 ? "attempt" : "attempts"}
                              </span>
                            </div>
                          </div>
                          <div className="flex max-w-full flex-wrap items-center gap-2">
                            {deck.activeSession && (
                              <Link
                                href={`/quiz/${deck.activeSession.id}`}
                                className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-primary px-3 py-2 text-xs font-medium text-on-primary tabular-nums transition duration-150 ease-out hover:bg-secondary active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3.5"
                              >
                                <Play
                                  className="h-3.5 w-3.5 shrink-0 translate-x-[1px]"
                                  aria-hidden="true"
                                />
                                Continue (Q
                                {Math.min(
                                  deck.activeSession.currentIndex + 1,
                                  deck.questionCount || 10
                                )}
                                /{deck.questionCount || 10})
                              </Link>
                            )}
                            <button
                              type="button"
                              disabled={Boolean(busyAction)}
                              onClick={() =>
                                void handleDeckAction(deck.id, "retake")
                              }
                              className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-[8px] border border-primary/25 bg-primary/10 px-3 py-2 text-xs font-medium text-primary transition duration-150 ease-out hover:bg-primary/15 enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60 sm:px-3.5"
                            >
                              {isRetaking ? (
                                <Loader2
                                  className="animate-icon-swap h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <RotateCcw
                                  className="animate-icon-swap h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              {isRetaking ? "Starting..." : "Retake"}
                            </button>
                            {!deck.activeSession && (
                              <button
                                type="button"
                                disabled={Boolean(busyAction)}
                                onClick={() =>
                                  void handleDeckAction(deck.id, "regenerate")
                                }
                                className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition duration-150 ease-out hover:bg-muted enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60 sm:px-3.5"
                              >
                                {isRegenerating ? (
                                  <Loader2
                                    className="animate-icon-swap h-3.5 w-3.5 animate-spin text-primary"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Sparkles
                                    className="animate-icon-swap h-3.5 w-3.5 text-primary"
                                    aria-hidden="true"
                                  />
                                )}
                                {isRegenerating ? "Generating..." : "New Questions"}
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="animate-card-enter min-w-0 max-w-full rounded-[12px] border border-border bg-card p-4 sm:p-5">
                <div className="mb-4 flex min-w-0 items-center justify-between gap-2">
                  <h2 className="min-w-0 flex-1 truncate text-base font-semibold tracking-[-0.01em] text-foreground sm:text-lg">
                    Recent quiz attempts
                  </h2>
                  <Link
                    href="/attempts"
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] px-3 py-2 text-xs font-medium text-primary transition duration-150 ease-out hover:bg-primary/10 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                  >
                    See more
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                </div>

                {data.recentSessions.length === 0 ? (
                  <div className="rounded-[8px] border border-border bg-background p-6 text-center">
                    <p className="text-sm font-medium text-foreground">
                      No attempts recorded yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Start a quiz to see your score history and peak frustration.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {data.recentSessions.slice(0, 3).map((session, idx) => {
                      const isDone = session.status === "completed";
                      const href = isDone
                        ? `/results/${session.id}`
                        : `/quiz/${session.id}`;
                      return (
                        <li
                          key={session.id}
                          style={{ "--stagger-index": idx } as CSSProperties}
                          className="animate-list-item min-w-0"
                        >
                          <Link
                            href={href}
                            className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3 rounded-[8px] border border-border bg-background p-4 transition-colors duration-150 ease-out hover:border-primary/40 hover:bg-muted/50 active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-4"
                          >
                            <div className="min-w-0 flex-1 basis-40 sm:basis-52">
                              <p className="leading-snug font-medium text-foreground [overflow-wrap:anywhere]">
                                {session.deckTitle}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                {isDone ? (
                                  <>
                                    <span className="tabular-nums">
                                      Score: {session.score}/10
                                    </span>
                                    <span className="tabular-nums">
                                      Peak frustration: {session.peakFrustration}%
                                    </span>
                                  </>
                                ) : (
                                  <span className="tabular-nums">
                                    In progress · Question{" "}
                                    {Math.min(session.currentIndex + 1, 10)} of 10
                                  </span>
                                )}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-[6px] border px-3 py-1 text-xs font-medium ${
                                isDone
                                  ? "border-success-border bg-success-surface text-success"
                                  : "border-primary/25 bg-primary/10 text-primary"
                              }`}
                            >
                              {isDone ? "Review" : "Resume"}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
