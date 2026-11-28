"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Flame,
  Layers,
  Loader2,
  PlusCircle,
  Trophy,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";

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
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    <div className="min-h-screen bg-background">
      <AppNav userName={data?.user.name} />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              {data ? `Hey ${data.user.name}, ready to study?` : "Your Study Dashboard"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Track your 10-question quizzes, saved decks, and how hard you pushed Pip.
            </p>
          </div>
          <Link
            href="/create"
            className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-on-primary shadow-md transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <PlusCircle className="h-5 w-5" aria-hidden="true" />
            Create New 10-Question Quiz
          </Link>
        </div>

        {loading && (
          <div className="mt-10 flex items-center justify-center gap-2 rounded-2xl border border-border bg-card p-10 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            <span>Loading your study stats...</span>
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
              className="min-h-11 rounded-xl bg-destructive px-4 py-2 text-xs font-bold text-on-destructive cursor-pointer"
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
              className="mt-8 grid gap-4 sm:grid-cols-3"
            >
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-muted-foreground">
                    Quizzes Completed
                  </span>
                  <Trophy className="h-5 w-5 text-primary" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-bold text-foreground">
                  {data.stats.quizzesCompleted}
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-muted-foreground">
                    Average Score
                  </span>
                  <Award className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-bold text-foreground">
                  {data.stats.averageScore}%
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-muted-foreground">
                    Peak Frustration Survived
                  </span>
                  <Flame className="h-5 w-5 text-rose-600" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-bold text-foreground">
                  {data.stats.peakFrustrationSurvived}%
                </p>
              </div>
            </section>

            {/* Saved Decks & Recent Attempts */}
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-2 text-lg font-bold text-foreground">
                    <Layers className="h-5 w-5 text-primary" aria-hidden="true" />
                    Saved Study Decks
                  </h2>
                  <span className="text-xs font-bold text-muted-foreground">
                    {data.decks.length} total
                  </span>
                </div>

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
                      className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary"
                    >
                      Create Deck
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {data.decks.map((deck) => (
                      <li
                        key={deck.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-4"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-foreground">
                            {deck.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {deck.questionCount} questions · {deck.attemptCount}{" "}
                            {deck.attemptCount === 1 ? "attempt" : "attempts"}
                          </p>
                        </div>
                        <Link
                          href={`/create?topic=${encodeURIComponent(deck.title)}`}
                          className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-primary transition hover:bg-muted"
                        >
                          New Quiz
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-2 text-lg font-bold text-foreground">
                    <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
                    Recent Quiz Attempts
                  </h2>
                  <span className="text-xs font-bold text-muted-foreground">
                    Latest {data.recentSessions.length}
                  </span>
                </div>

                {data.recentSessions.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-muted/60 p-6 text-center">
                    <p className="text-sm font-semibold text-foreground">
                      No attempts recorded yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Start a quiz and see if you can keep Pip chill!
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {data.recentSessions.map((session) => {
                      const isDone = session.status === "completed";
                      const href = isDone
                        ? `/results/${session.id}`
                        : `/quiz/${session.id}`;
                      return (
                        <li key={session.id}>
                          <Link
                            href={href}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-4 transition hover:border-primary/40 hover:bg-muted/50"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-bold text-foreground">
                                {session.deckTitle}
                              </p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {isDone
                                  ? `Score: ${session.score}/10 · Peak frustration: ${session.peakFrustration}%`
                                  : `In progress · Question ${Math.min(session.currentIndex + 1, 10)} of 10`}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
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
