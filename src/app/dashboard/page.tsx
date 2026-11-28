"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Flame,
  Layers,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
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

      <main className="mx-auto w-full max-w-[1600px] space-y-5 px-4 pt-4 pb-8 sm:space-y-6 sm:px-6 sm:pt-6 lg:px-10">
        <div className="min-w-0 space-y-1">
          <h1 className="break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {data ? `Hey ${data.user.name}, ready to study?` : "Your Study Dashboard"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Track your 10-question quizzes, saved decks, and study streak.
          </p>
        </div>

        {loading && (
          <div role="status" aria-label="Loading dashboard" className="space-y-5 sm:space-y-6">
            <span className="sr-only">Loading your study stats...</span>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 sm:gap-4">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-5 w-5 rounded-full" />
                  </div>
                  <Skeleton className="mt-3 h-9 w-20" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {[0, 1].map((col) => (
                <div
                  key={col}
                  className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5"
                >
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <Skeleton className="h-5 w-44" />
                    <Skeleton className="h-8 w-20" />
                  </div>
                  <div className="space-y-3">
                    {[0, 1, 2].map((row) => (
                      <div
                        key={row}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3.5 sm:p-4"
                      >
                        <div className="min-w-0 flex-1 space-y-2">
                          <Skeleton className="h-4 w-3/4" />
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                        <Skeleton className="h-10 w-24 shrink-0" />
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
            className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-sm font-semibold text-destructive"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="min-h-11 rounded-xl bg-destructive px-4 py-2 text-xs font-bold text-on-destructive transition-all duration-200 active:scale-[0.98] cursor-pointer"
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
              className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 sm:gap-4"
            >
              <div className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm transition-all duration-200 hover:border-primary/30 hover:shadow-md sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-muted-foreground">
                    Quizzes Completed
                  </span>
                  <Trophy className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                </div>
                <p className="mt-1.5 text-3xl font-bold text-foreground tabular-nums">
                  {data.stats.quizzesCompleted}
                </p>
              </div>

              <div className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm transition-all duration-200 hover:border-primary/30 hover:shadow-md sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-muted-foreground">
                    Average Score
                  </span>
                  <Award className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                </div>
                <p className="mt-1.5 text-3xl font-bold text-foreground tabular-nums">
                  {data.stats.averageScore}%
                </p>
              </div>

              <div className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm transition-all duration-200 hover:border-primary/30 hover:shadow-md sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-muted-foreground">
                    Peak Frustration Survived
                  </span>
                  <Flame className="h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
                </div>
                <p className="mt-1.5 text-3xl font-bold text-foreground tabular-nums">
                  {data.stats.peakFrustrationSurvived}%
                </p>
              </div>
            </section>

            {/* Saved Decks & Recent Attempts */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="min-w-0 max-w-full rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
                <div className="mb-3.5 flex min-w-0 items-center justify-between gap-2 sm:mb-4">
                  <h2 className="inline-flex min-w-0 flex-1 items-center gap-2 text-base font-bold text-foreground sm:text-lg">
                    <Layers className="h-4 w-4 shrink-0 text-primary sm:h-5 sm:w-5" aria-hidden="true" />
                    <span className="truncate">Saved Study Decks</span>
                  </h2>
                  <Link
                    href="/decks"
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-bold text-primary transition-all duration-200 hover:bg-primary/10 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-1.5 sm:px-3 sm:text-sm"
                  >
                    See more
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                </div>

                {actionError && (
                  <div
                    role="alert"
                    className="mb-3 break-words [overflow-wrap:anywhere] rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-semibold text-destructive"
                  >
                    {actionError}
                  </div>
                )}

                {busyAction?.type === "regenerate" && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mb-3 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs font-semibold text-primary"
                  >
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>
                      Generating 10 fresh questions from your saved notes (usually 30–60s)...
                    </span>
                  </div>
                )}

                {data.decks.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-muted/60 p-6 text-center">
                    <p className="text-sm font-semibold text-foreground">
                      No study decks yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Paste your notes or upload a PDF to build your first 10-question deck.
                    </p>
                    <Link
                      href="/create"
                      className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary transition-all duration-200 hover:bg-secondary active:scale-[0.98]"
                    >
                      Create Deck
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {data.decks.slice(0, 3).map((deck) => {
                      const isRetaking =
                        busyAction?.deckId === deck.id &&
                        busyAction.type === "retake";
                      const isRegenerating =
                        busyAction?.deckId === deck.id &&
                        busyAction.type === "regenerate";
                      return (
                        <li
                          key={deck.id}
                          className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3.5 transition-all duration-200 hover:border-primary/30 sm:gap-4 sm:p-4"
                        >
                          <div className="min-w-0 flex-1 basis-40 sm:basis-56">
                            <p className="leading-snug font-bold text-foreground [overflow-wrap:anywhere]">
                              {deck.title}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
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
                                className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3 py-2 text-xs font-bold text-on-primary shadow-sm transition-all duration-200 hover:bg-secondary active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3.5"
                              >
                                <Play
                                  className="h-3.5 w-3.5 shrink-0"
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
                              className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2 text-xs font-bold text-primary transition-all duration-200 hover:bg-primary/15 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60 sm:px-3.5"
                            >
                              {isRetaking ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <RotateCcw
                                  className="h-3.5 w-3.5"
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
                                className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-all duration-200 hover:bg-muted active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60 sm:px-3.5"
                              >
                                {isRegenerating ? (
                                  <Loader2
                                    className="h-3.5 w-3.5 animate-spin text-primary"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Sparkles
                                    className="h-3.5 w-3.5 text-primary"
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

              <section className="min-w-0 max-w-full rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
                <div className="mb-3.5 flex min-w-0 items-center justify-between gap-2 sm:mb-4">
                  <h2 className="inline-flex min-w-0 flex-1 items-center gap-2 text-base font-bold text-foreground sm:text-lg">
                    <BookOpen className="h-4 w-4 shrink-0 text-primary sm:h-5 sm:w-5" aria-hidden="true" />
                    <span className="truncate">Recent Quiz Attempts</span>
                  </h2>
                  <Link
                    href="/attempts"
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-bold text-primary transition-all duration-200 hover:bg-primary/10 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-1.5 sm:px-3 sm:text-sm"
                  >
                    See more
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                </div>

                {data.recentSessions.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-muted/60 p-6 text-center">
                    <p className="text-sm font-semibold text-foreground">
                      No attempts recorded yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Start a quiz and see how well you score!
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {data.recentSessions.slice(0, 3).map((session) => {
                      const isDone = session.status === "completed";
                      const href = isDone
                        ? `/results/${session.id}`
                        : `/quiz/${session.id}`;
                      return (
                        <li key={session.id} className="min-w-0">
                          <Link
                            href={href}
                            className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3.5 transition-all duration-200 hover:border-primary/40 hover:bg-muted/50 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-4 sm:p-4"
                          >
                            <div className="min-w-0 flex-1 basis-40 sm:basis-52">
                              <p className="leading-snug font-bold text-foreground [overflow-wrap:anywhere]">
                                {session.deckTitle}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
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
                                  <span>
                                    In progress · Question{" "}
                                    {Math.min(session.currentIndex + 1, 10)} of 10
                                  </span>
                                )}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                                isDone
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-violet-100 text-violet-800"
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
