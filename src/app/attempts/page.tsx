"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Flame,
  Loader2,
  PlusCircle,
  Trophy,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";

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

export default function AttemptsPage() {
  const [data, setData] = useState<AttemptsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadAttempts() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/attempts", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to load quiz attempts.");
      }
      setData((await res.json()) as AttemptsResponse);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load quiz attempts."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAttempts();
  }, []);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav userName={data?.user.name} userEmail={data?.user.email} />

      <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:space-y-8 sm:px-8 sm:py-10 lg:px-12">
        <div className="flex min-w-0 flex-col items-start gap-3">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 py-1 text-sm font-semibold text-primary transition hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            Back to Dashboard
          </Link>
          <div className="min-w-0 space-y-1.5">
            <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              <BookOpen className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" aria-hidden="true" />
              <span className="min-w-0 break-words">All Quiz Attempts</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Review past quiz results or pick up any in-progress session right where you left off.
            </p>
          </div>
        </div>

        {loading && (
          <div className="mt-8 flex items-center justify-center gap-2 rounded-3xl border border-border bg-card p-12 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            <span>Loading your quiz history...</span>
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
              onClick={() => void loadAttempts()}
              className="min-h-11 rounded-xl bg-destructive px-4 py-2 text-xs font-bold text-on-destructive cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {data && !loading && (
          <section aria-label="Quiz attempts history" className="mt-8">
            {data.attempts.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
                <p className="text-base font-bold text-foreground">
                  No quiz attempts yet
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Start a quiz to see your score history and Pip&apos;s peak frustration.
                </p>
                <Link
                  href="/create"
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  Start First Quiz
                </Link>
              </div>
            ) : (
              <ul className="space-y-4">
                {data.attempts.map((attempt) => {
                  const isDone = attempt.status === "completed";
                  const href = isDone
                    ? `/results/${attempt.id}`
                    : `/quiz/${attempt.id}`;
                  const dateLabel = new Date(
                    attempt.completedAt ?? attempt.startedAt
                  ).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });

                  return (
                    <li
                      key={attempt.id}
                      className="flex min-w-0 max-w-full flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:p-6"
                    >
                      <div className="min-w-0 flex-1">
                        <h2 className="text-base leading-snug font-bold text-foreground [overflow-wrap:anywhere]">
                          {attempt.deckTitle}
                        </h2>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Trophy
                              className="h-3.5 w-3.5 text-primary"
                              aria-hidden="true"
                            />
                            {isDone
                              ? `Score: ${attempt.score}/10`
                              : `In progress · Q${Math.min(attempt.currentIndex + 1, 10)}/10`}
                          </span>
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Flame
                              className="h-3.5 w-3.5 text-rose-600"
                              aria-hidden="true"
                            />
                            Peak frustration: {attempt.peakFrustration}%
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar
                              className="h-3.5 w-3.5 text-muted-foreground"
                              aria-hidden="true"
                            />
                            {dateLabel}
                          </span>
                        </div>
                      </div>

                      <Link
                        href={href}
                        className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                          isDone
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200/80"
                            : "bg-primary text-on-primary shadow-sm hover:bg-secondary"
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
          </section>
        )}
      </main>
    </div>
  );
}
