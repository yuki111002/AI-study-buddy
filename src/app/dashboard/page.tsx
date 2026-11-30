"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flame,
  History,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { BookOpeningOverlay } from "@/components/BookOpeningOverlay";
import { StudySpiritSvg, getMascotImageSrc } from "@/components/CornerBuddy";
import { Skeleton } from "@/components/Skeleton";
import {
  BUDDY_NAMES,
  type BuddyCharacter,
  type BuddyLanguage,
  type BuddyMode,
} from "@/lib/frustration";

interface DashboardData {
  user: { id: string; name: string; email: string };
  buddyCharacter?: BuddyCharacter;
  buddyMode?: BuddyMode;
  buddyLanguage?: BuddyLanguage;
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
  const [showWelcomeBook, setShowWelcomeBook] = useState(false);
  const [welcomeExiting, setWelcomeExiting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("welcome") !== "1") return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      router.replace("/dashboard");
      return;
    }

    setShowWelcomeBook(true);
    let hideTimer: number | null = null;
    const fadeTimer = window.setTimeout(() => {
      setWelcomeExiting(true);
      hideTimer = window.setTimeout(() => {
        setShowWelcomeBook(false);
        setWelcomeExiting(false);
        router.replace("/dashboard");
      }, 200);
    }, 550);

    return () => {
      window.clearTimeout(fadeTimer);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, [router]);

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

  const buddyCharacter: BuddyCharacter = data?.buddyCharacter ?? "pip";
  const buddyMode: BuddyMode = data?.buddyMode ?? "patient";
  const buddyLanguage: BuddyLanguage = data?.buddyLanguage ?? "en";
  const buddyName = BUDDY_NAMES[buddyCharacter];
  const modeLabel = buddyMode === "extreme" ? "Extreme" : "Patient";
  const languageLabel = buddyLanguage === "tl" ? "Tagalog" : "English";

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav userName={data?.user.name} userEmail={data?.user.email} />

      <main className="mx-auto w-full max-w-[1600px] space-y-8 px-4 pt-6 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 lg:px-10">
        {/* Header + Compact Active Study Buddy Strip */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h1 className="text-balance break-words text-[28px] leading-[1.15] font-medium tracking-[-0.01em] text-foreground sm:text-[32px]">
              Study dashboard
            </h1>
            {data?.user.name && (
              <p className="mt-1 text-sm text-muted-foreground">
                Signed in as {data.user.name}
              </p>
            )}
          </div>

          {data && !loading && (
            <div
              data-testid="active-buddy-strip"
              className="dashboard-card-shadow flex items-center justify-between gap-3 rounded-2xl border border-border bg-card/90 px-3.5 py-2.5 shadow-[0_6px_24px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_24px_rgba(0,0,0,0.35)] sm:justify-start"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted ring-1 ring-border">
                  {buddyCharacter === "pip" ? (
                    <StudySpiritSvg
                      mood="chill"
                      isSpeaking={false}
                      className="h-9 w-9 !drop-shadow-none"
                    />
                  ) : (
                    <img
                      width={44}
                      height={44}
                      src={getMascotImageSrc(buddyCharacter, "chill", buddyMode, 0)}
                      alt={`${buddyName} active study buddy`}
                      className="h-11 w-11 rounded-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {buddyName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {modeLabel} · {languageLabel}
                  </p>
                </div>
              </div>
              <Link
                href="/settings"
                className="group inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium text-primary transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-primary/10 hover:shadow-sm active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span>Customize</span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          )}
        </div>

        {loading && (
          <div role="status" aria-label="Loading dashboard" className="space-y-8">
            <span className="sr-only">Loading your study stats...</span>
            <div className="grid grid-cols-1 divide-y divide-border border-y border-border py-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-3 py-4 sm:px-6 sm:py-0 sm:first:pl-0">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-1.5 w-full" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              {[0, 1].map((col) => (
                <div key={col} className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                    <Skeleton className="h-5 w-44" />
                    <Skeleton className="h-9 w-20" />
                  </div>
                  {[0, 1, 2].map((row) => (
                    <div
                      key={row}
                      className="flex min-h-[72px] items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                      <Skeleton className="h-11 w-24 shrink-0" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {error && !loading && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-sm font-medium text-destructive"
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
            {/* Open Metric Columns separated by clean hairline dividers (no heavy boxes) */}
            <section
              aria-label="Study statistics"
              className="grid grid-cols-1 divide-y divide-border border-y border-border py-2 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-5"
            >
              <div
                style={{ "--stagger-index": 0 } as CSSProperties}
                className="animate-list-item min-w-0 py-4 sm:py-0 sm:pr-6"
              >
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Quizzes completed</span>
                </div>
                <p className="mt-2 text-[32px] leading-none font-medium text-foreground tabular-nums">
                  {data.stats.quizzesCompleted}
                </p>
              </div>

              <div
                style={{ "--stagger-index": 1 } as CSSProperties}
                className="animate-list-item min-w-0 py-4 sm:px-6 sm:py-0"
              >
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Target
                    className="h-4 w-4 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <span>Average score</span>
                </div>
                <p className="mt-2 text-[32px] leading-none font-medium text-foreground tabular-nums">
                  {data.stats.averageScore}%
                </p>
                <div
                  aria-hidden="true"
                  className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-border"
                >
                  <div
                    data-testid="avg-score-bar"
                    className="h-full rounded-full bg-success transition-[width] duration-300 ease-out"
                    style={{
                      width: `${Math.max(0, Math.min(100, data.stats.averageScore))}%`,
                    }}
                  />
                </div>
              </div>

              <div
                style={{ "--stagger-index": 2 } as CSSProperties}
                className="animate-list-item min-w-0 py-4 sm:py-0 sm:pl-6"
              >
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Flame
                    className="h-4 w-4 shrink-0 text-amber-500"
                    aria-hidden="true"
                  />
                  <span>Peak frustration survived</span>
                </div>
                <p className="mt-2 text-[32px] leading-none font-medium text-foreground tabular-nums">
                  {data.stats.peakFrustrationSurvived}%
                </p>
                <div
                  aria-hidden="true"
                  className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-border"
                >
                  <div
                    data-testid="peak-frustration-bar"
                    className="h-full rounded-full bg-amber-500 transition-[width] duration-300 ease-out"
                    style={{
                      width: `${Math.max(0, Math.min(100, data.stats.peakFrustrationSurvived))}%`,
                    }}
                  />
                </div>
              </div>
            </section>

            {/* Saved Decks & Recent Attempts (elevated surfaces with colorful section badges & score pills) */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
              <section className="animate-card-enter dashboard-card-shadow min-w-0 max-w-full rounded-2xl border border-border bg-card p-5 shadow-sm shadow-[0_6px_24px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_24px_rgba(0,0,0,0.35)] sm:p-6">
                <div className="mb-2 flex min-w-0 items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h2 className="min-w-0 flex-1 truncate text-base font-semibold tracking-normal text-foreground sm:text-lg">
                      Saved study decks
                    </h2>
                  </div>
                  <Link
                    href="/decks"
                    className="group inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium text-primary transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-primary/10 hover:shadow-sm active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                  >
                    See more
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>

                {actionError && (
                  <div
                    role="alert"
                    className="animate-bubble-in my-3 break-words [overflow-wrap:anywhere] rounded-[8px] border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive"
                  >
                    {actionError}
                  </div>
                )}

                {busyAction?.type === "regenerate" && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="animate-bubble-in my-3 flex items-center gap-2 rounded-[8px] border border-primary/20 bg-primary/5 px-3 py-2.5 text-xs font-medium text-primary"
                  >
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>
                      Generating 10 fresh questions from your saved notes (usually 30–60s)...
                    </span>
                  </div>
                )}

                {data.decks.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-sm font-medium text-foreground">
                      No study decks yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Paste your notes or upload a PDF to build your first 10-question deck.
                    </p>
                    <Link
                      href="/create"
                      className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary active:scale-[0.97]"
                    >
                      Create deck
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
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
                          className="animate-list-item flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3 py-4 sm:gap-4"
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
                                className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3 py-2 text-xs font-medium text-on-primary tabular-nums transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-secondary hover:shadow-sm active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3.5"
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
                              className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2 text-xs font-medium text-primary transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-primary/15 hover:shadow-sm enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60 disabled:hover:translate-y-0 sm:px-3.5"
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
                                className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-muted hover:shadow-sm enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60 disabled:hover:translate-y-0 sm:px-3.5"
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

              <section className="animate-card-enter dashboard-card-shadow min-w-0 max-w-full rounded-2xl border border-border bg-card p-5 shadow-sm shadow-[0_6px_24px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_24px_rgba(0,0,0,0.35)] sm:p-6">
                <div className="mb-2 flex min-w-0 items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                      <History className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h2 className="min-w-0 flex-1 truncate text-base font-semibold tracking-normal text-foreground sm:text-lg">
                      Recent quiz attempts
                    </h2>
                  </div>
                  <Link
                    href="/attempts"
                    className="group inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium text-primary transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-primary/10 hover:shadow-sm active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                  >
                    See more
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>

                {data.recentSessions.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-sm font-medium text-foreground">
                      No attempts recorded yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Start a quiz to see your score history and peak frustration.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {data.recentSessions.slice(0, 3).map((session, idx) => {
                      const isDone = session.status === "completed";
                      const href = isDone
                        ? `/results/${session.id}`
                        : `/quiz/${session.id}`;
                      const scoreTier =
                        session.score >= 7
                          ? "high"
                          : session.score >= 4
                            ? "mid"
                            : "low";
                      const scorePillClass =
                        scoreTier === "high"
                          ? "border-success-border bg-success-surface text-success"
                          : scoreTier === "mid"
                            ? "score-pill-mid"
                            : "border-destructive-border bg-destructive-surface text-destructive";
                      return (
                        <li
                          key={session.id}
                          style={{ "--stagger-index": idx } as CSSProperties}
                          className="animate-list-item min-w-0"
                        >
                          <Link
                            href={href}
                            className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-4 transition-colors duration-150 ease-out hover:bg-muted/60 active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-4"
                          >
                            <div className="min-w-0 flex-1 basis-40 sm:basis-52">
                              <p className="leading-snug font-medium text-foreground [overflow-wrap:anywhere]">
                                {session.deckTitle}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                {isDone ? (
                                  <>
                                    <span
                                      data-score-tier={scoreTier}
                                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums ${scorePillClass}`}
                                    >
                                      {session.score}/10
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
                              className={`shrink-0 rounded-lg border px-3 py-1 text-xs font-medium ${
                                isDone
                                  ? "border-border bg-background text-foreground"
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

      {showWelcomeBook && <BookOpeningOverlay exiting={welcomeExiting} />}
    </div>
  );
}
