"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Flame,
  LayoutDashboard,
  Loader2,
  PlusCircle,
  RotateCcw,
  Trophy,
  Volume2,
  XCircle,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { CornerBuddy } from "@/components/CornerBuddy";
import { Skeleton } from "@/components/Skeleton";
import { useBuddyVoice } from "@/hooks/useBuddyVoice";
import {
  BUDDY_NAMES,
  type BuddyCharacter,
  type BuddyLanguage,
  type BuddyMode,
  type BuddyVisualMood,
} from "@/lib/frustration";

interface ResultsResponse {
  sessionId: string;
  deckId: string;
  deckTitle: string;
  status: string;
  score: number;
  wrongCount: number;
  totalQuestions: number;
  frustrationScore: number;
  peakFrustration: number;
  moodState: string;
  buddyCharacter?: BuddyCharacter;
  buddyMode?: BuddyMode;
  buddyLanguage?: BuddyLanguage;
  closingReaction: {
    mood: BuddyVisualMood;
    line: string;
  };
  attempts: Array<{
    id: string;
    questionId: string;
    orderIndex: number;
    prompt: string;
    options: string[];
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    frustrationAfter: number;
    moodAfter: string;
    buddyLine: string;
    explanation: string;
  }>;
}

export default function ResultsPage() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const sessionId = params.sessionId;

  const [results, setResults] = useState<ResultsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const { speak, stop, isSpeaking, muted, toggleMute, autoplayBlocked } =
    useBuddyVoice();
  const autoSpokenSessionRef = useRef<string | null>(null);

  async function handleRetryQuiz() {
    if (!results || retrying) return;
    stop();
    setRetrying(true);
    setRetryError(null);
    try {
      const res = await fetch(
        `/api/decks/${encodeURIComponent(results.deckId)}/retake`,
        { method: "POST" }
      );
      const body = (await res.json().catch(() => ({}))) as {
        sessionId?: string;
        error?: string;
      };
      if (!res.ok || !body.sessionId) {
        throw new Error(body.error ?? "Unable to restart this quiz.");
      }
      router.push(`/quiz/${body.sessionId}`);
    } catch (err) {
      setRetryError(
        err instanceof Error ? err.message : "Could not restart this quiz."
      );
      setRetrying(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/quiz/${encodeURIComponent(sessionId)}/results`,
          { cache: "no-store" }
        );
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Unable to load results.");
        }
        const data = (await res.json()) as ResultsResponse;
        if (active) {
          setResults(data);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load results.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
      stop();
    };
  }, [sessionId, stop]);

  const closingLine =
    results?.closingReaction?.line?.trim() ||
    "Quiz complete! Check your review below to see how you did.";
  const closingMood: BuddyVisualMood = results?.closingReaction?.mood ?? "chill";
  const buddyCharacter: BuddyCharacter = results?.buddyCharacter ?? "pip";
  const buddyMode: BuddyMode = results?.buddyMode ?? "patient";
  const buddyLanguage: BuddyLanguage = results?.buddyLanguage ?? "en";
  const buddyName = BUDDY_NAMES[buddyCharacter];

  useEffect(() => {
    if (
      !results ||
      muted ||
      autoSpokenSessionRef.current === results.sessionId
    ) {
      return;
    }
    autoSpokenSessionRef.current = results.sessionId;
    void speak(
      closingLine,
      results.peakFrustration,
      closingMood,
      buddyCharacter,
      buddyLanguage
    );
  }, [results, muted, speak, closingLine, closingMood, buddyCharacter, buddyLanguage]);

  const percent = results
    ? Math.round((results.score / results.totalQuestions) * 100)
    : 0;

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav />

      <main className="mx-auto w-full max-w-[1600px] px-4 pt-4 pb-24 sm:px-6 sm:pt-6 sm:pb-10 lg:px-10">
        {loading && (
          <div role="status" aria-label="Loading quiz review" className="space-y-6">
            <span className="sr-only">Loading your quiz review...</span>
            <div className="grid grid-cols-1 items-center gap-5 rounded-3xl border border-border bg-card p-4 shadow-xl sm:p-6 lg:grid-cols-2">
              <div className="space-y-4">
                <Skeleton className="h-3.5 w-44" />
                <Skeleton className="h-9 w-3/4" />
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton className="h-24 w-full rounded-2xl" />
                  <Skeleton className="h-24 w-full rounded-2xl" />
                </div>
                <div className="flex flex-wrap gap-3">
                  <Skeleton className="h-11 w-36" />
                  <Skeleton className="h-11 w-28" />
                  <Skeleton className="h-11 w-28" />
                </div>
              </div>
              <div className="flex flex-col items-center gap-3 sm:items-end">
                <Skeleton className="h-24 w-full max-w-sm rounded-2xl" />
                <Skeleton className="h-24 w-24 rounded-full" />
              </div>
            </div>
            <div className="space-y-4">
              <Skeleton className="h-7 w-64" />
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
                >
                  <Skeleton className="h-5 w-4/5" />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                  <Skeleton className="h-16 w-full" />
                </div>
              ))}
            </div>
          </div>
        )}

        {error && !loading && (
          <div
            role="alert"
            className="rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-sm font-semibold text-destructive"
          >
            {error}
          </div>
        )}

        {results && !loading && (
          <div className="space-y-6">
            {/* Summary Banner */}
            <section className="grid grid-cols-1 items-center gap-5 rounded-3xl border border-border bg-card p-4 shadow-xl sm:p-6 lg:grid-cols-2">
              <div className="min-w-0">
                <p className="text-xs font-bold tracking-wide text-primary uppercase">
                  Quiz Complete · {results.deckTitle}
                </p>
                <h1 className="mt-1 text-3xl font-bold text-foreground sm:text-4xl">
                  You scored {results.score}/{results.totalQuestions} ({percent}%)
                </h1>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-border bg-background p-4">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                      <Trophy className="h-4 w-4 text-primary" aria-hidden="true" />
                      Final Score
                    </span>
                    <p className="mt-1 text-2xl font-bold text-foreground">
                      {results.score}/{results.totalQuestions}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border bg-background p-4">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                      <Flame className="h-4 w-4 text-rose-600" aria-hidden="true" />
                      Peak Frustration
                    </span>
                    <p className="mt-1 text-2xl font-bold text-foreground">
                      {results.peakFrustration}%
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={retrying}
                    onClick={() => void handleRetryQuiz()}
                    className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary shadow-sm transition-all duration-200 hover:bg-secondary active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
                  >
                    {retrying ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    )}
                    {retrying ? "Starting..." : "Retry This Quiz"}
                  </button>
                  <Link
                    href="/create"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 px-4 py-2 text-sm font-bold text-primary transition hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <PlusCircle className="h-4 w-4" aria-hidden="true" />
                    New Quiz
                  </Link>
                  <Link
                    href="/dashboard"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-sm font-bold text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <LayoutDashboard className="h-4 w-4 text-primary" aria-hidden="true" />
                    Dashboard
                  </Link>
                </div>
                {retryError && (
                  <p
                    role="alert"
                    className="mt-3 text-xs font-semibold text-destructive"
                  >
                    {retryError}
                  </p>
                )}
              </div>

              <div className="flex min-w-0 flex-col items-center gap-3 sm:items-end">
                <CornerBuddy
                  mood={closingMood}
                  isSpeaking={isSpeaking}
                  dialogue={closingLine}
                  frustrationScore={results.peakFrustration}
                  muted={muted}
                  onToggleMute={toggleMute}
                  variant="inline"
                  character={buddyCharacter}
                  buddyMode={buddyMode}
                />
                <button
                  type="button"
                  onClick={() =>
                    void speak(
                      closingLine,
                      results.peakFrustration,
                      closingMood,
                      buddyCharacter,
                      buddyLanguage
                    )
                  }
                  className={`inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer ${
                    autoplayBlocked
                      ? "bg-primary text-on-primary shadow-md hover:bg-secondary"
                      : "border border-primary/25 bg-primary/10 text-primary hover:bg-primary/15"
                  }`}
                >
                  <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Play {buddyName}&apos;s Closing Remarks
                </button>
                {autoplayBlocked && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="text-xs font-semibold text-primary"
                  >
                    Tap to hear {buddyName}&apos;s closing remarks.
                  </p>
                )}
              </div>
            </section>

            {/* Question-by-Question Review */}
            <section aria-label="Question-by-question review" className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">
                Question-by-Question Review
              </h2>

              {results.attempts.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
                  No answers recorded yet for this session.
                </div>
              ) : (
                results.attempts.map((attempt) => (
                  <article
                    key={attempt.id}
                    className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-foreground">
                        {attempt.orderIndex + 1}. {attempt.prompt}
                      </h3>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                          attempt.isCorrect
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {attempt.isCorrect ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Correct
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Missed · Frustration {attempt.frustrationAfter}%
                          </>
                        )}
                      </span>
                    </div>

                    <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                      <div className="rounded-xl bg-background p-3">
                        <span className="text-xs font-bold text-muted-foreground uppercase">
                          Your Answer
                        </span>
                        <p
                          className={`mt-0.5 font-semibold ${
                            attempt.isCorrect ? "text-emerald-700" : "text-destructive"
                          }`}
                        >
                          {attempt.options[attempt.selectedIndex] ?? "—"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-background p-3">
                        <span className="text-xs font-bold text-muted-foreground uppercase">
                          Correct Answer
                        </span>
                        <p className="mt-0.5 font-semibold text-emerald-700">
                          {attempt.options[attempt.correctIndex] ?? "—"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 rounded-xl border border-border bg-muted/60 p-3.5 text-sm">
                      <p className="font-semibold text-foreground">
                        <span className="text-primary">Explanation:</span>{" "}
                        {attempt.explanation}
                      </p>
                      <p className="mt-1.5 text-xs italic text-muted-foreground">
                        {buddyName} said: &ldquo;{attempt.buddyLine}&rdquo;
                      </p>
                    </div>
                  </article>
                ))
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
