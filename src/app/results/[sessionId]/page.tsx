"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  CheckCircle2,
  LayoutDashboard,
  Loader2,
  PlusCircle,
  RotateCcw,
  Volume2,
  XCircle,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { CornerBuddy } from "@/components/CornerBuddy";
import { Skeleton } from "@/components/Skeleton";
import { useBuddyVoice } from "@/hooks/useBuddyVoice";
import {
  fetchWithTimeout,
  getFriendlyFetchError,
} from "@/lib/fetch-with-timeout";
import {
  BUDDY_NAMES,
  normalizeBuddyCharacter,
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
  const retryLockRef = useRef(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const { speak, stop, isSpeaking, muted, toggleMute, autoplayBlocked } =
    useBuddyVoice();
  const stopVoiceRef = useRef(stop);
  stopVoiceRef.current = stop;
  const autoSpokenSessionRef = useRef<string | null>(null);

  async function handleRetryQuiz() {
    if (!results || retrying || retryLockRef.current) return;
    retryLockRef.current = true;
    stop();
    setRetrying(true);
    setRetryError(null);
    try {
      const res = await fetchWithTimeout(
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
        getFriendlyFetchError(err, "Could not restart this quiz.")
      );
      retryLockRef.current = false;
      setRetrying(false);
    }
  }

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithTimeout(
        `/api/quiz/${encodeURIComponent(sessionId)}/results`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Unable to load results.");
      }
      setResults((await res.json()) as ResultsResponse);
    } catch (err) {
      setError(getFriendlyFetchError(err, "Failed to load results."));
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void loadResults();
    return () => {
      stopVoiceRef.current();
    };
  }, [loadResults]);

  const closingLine =
    results?.closingReaction?.line?.trim() ||
    "Quiz complete! Check your review below to see how you did.";
  const closingMood: BuddyVisualMood = results?.closingReaction?.mood ?? "chill";
  const buddyCharacter: BuddyCharacter = normalizeBuddyCharacter(
    results?.buddyCharacter
  );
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
      buddyLanguage,
      { buddyMode }
    );
  }, [results, muted, speak, closingLine, closingMood, buddyCharacter, buddyLanguage, buddyMode]);

  const percent = results
    ? Math.round((results.score / results.totalQuestions) * 100)
    : 0;
  const resultSlots = Array.from(
    { length: results?.totalQuestions ?? 10 },
    (_, idx) => results?.attempts.find((a) => a.orderIndex === idx) ?? null
  );

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav />

      <main className="mx-auto w-full max-w-[1600px] px-4 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 lg:px-10">
        {loading && (
          <div role="status" aria-label="Loading quiz review" className="space-y-6">
            <span className="sr-only">Loading your quiz review...</span>
            <div className="grid grid-cols-1 items-center gap-5 rounded-[12px] border border-border bg-card p-5 sm:p-6 lg:grid-cols-2">
              <div className="space-y-4">
                <Skeleton className="h-3.5 w-44" />
                <Skeleton className="h-9 w-3/4" />
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton className="h-24 w-full rounded-[8px]" />
                  <Skeleton className="h-24 w-full rounded-[8px]" />
                </div>
                <div className="flex flex-wrap gap-3">
                  <Skeleton className="h-11 w-36" />
                  <Skeleton className="h-11 w-28" />
                  <Skeleton className="h-11 w-28" />
                </div>
              </div>
              <div className="flex flex-col items-center gap-3 sm:items-end">
                <Skeleton className="h-24 w-full max-w-sm rounded-[8px]" />
                <Skeleton className="h-24 w-24 rounded-full" />
              </div>
            </div>
            <div className="space-y-4">
              <Skeleton className="h-7 w-64" />
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="space-y-3 rounded-[12px] border border-border bg-card p-5"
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
            className="flex flex-wrap items-center justify-between gap-4 break-words [overflow-wrap:anywhere] rounded-[12px] border border-destructive/30 bg-destructive/10 p-5 text-sm font-medium text-destructive"
          >
            <span className="min-w-0 flex-1">{error}</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadResults()}
                className="min-h-11 rounded-[8px] bg-destructive px-4 py-2 text-xs font-medium text-on-destructive transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
              >
                Retry
              </button>
              <Link
                href="/dashboard"
                className="inline-flex min-h-11 items-center rounded-[8px] border border-border bg-card px-4 py-2 text-xs font-medium text-foreground transition duration-150 ease-out hover:bg-muted active:scale-[0.97]"
              >
                Dashboard
              </Link>
            </div>
          </div>
        )}

        {results && !loading && (
          <div className="space-y-6">
            {/* Summary Sheet */}
            <section className="animate-card-enter overflow-hidden rounded-[12px] border border-border bg-card">
              {/* 10-question outcome strip */}
              <div
                aria-hidden="true"
                className="grid grid-cols-10 gap-1 border-b border-border bg-muted/50 px-5 py-3 sm:px-6"
              >
                {resultSlots.map((attempt, idx) => (
                  <span
                    key={idx}
                    className={`h-1 rounded-[2px] ${
                      attempt
                        ? attempt.isCorrect
                          ? "bg-success"
                          : "bg-destructive"
                        : "bg-border"
                    }`}
                  />
                ))}
              </div>

              <div className="grid grid-cols-1 items-center gap-6 p-5 sm:p-6 lg:grid-cols-2">
                <div className="min-w-0">
                  <p className="break-words [overflow-wrap:anywhere] text-xs font-medium text-muted-foreground">
                    Quiz complete · {results.deckTitle}
                  </p>
                  <h1 className="mt-1 text-balance text-[1.75rem] leading-[1.15] font-medium tracking-[-0.01em] text-foreground tabular-nums sm:text-[2.25rem]">
                    You scored {results.score}/{results.totalQuestions} ({percent}%)
                  </h1>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="min-w-0 rounded-[8px] border border-border bg-background p-4">
                      <span className="text-xs font-normal text-muted-foreground">
                        Final score
                      </span>
                      <p className="mt-1.5 text-[1.75rem] leading-none font-medium text-foreground tabular-nums">
                        {results.score}/{results.totalQuestions}
                      </p>
                    </div>
                    <div className="min-w-0 rounded-[8px] border border-border bg-background p-4">
                      <span className="text-xs font-normal text-muted-foreground">
                        Peak frustration
                      </span>
                      <p className="mt-1.5 text-[1.75rem] leading-none font-medium text-foreground tabular-nums">
                        {results.peakFrustration}%
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={retrying}
                      onClick={() => void handleRetryQuiz()}
                      className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-[8px] bg-primary px-4 py-2 text-sm font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {retrying ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <RotateCcw className="animate-icon-swap h-4 w-4" aria-hidden="true" />
                      )}
                      {retrying ? "Starting..." : "Retry This Quiz"}
                    </button>
                    <Link
                      href="/create"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-[8px] border border-primary/25 bg-primary/10 px-4 py-2 text-sm font-medium text-primary transition duration-150 ease-out hover:bg-primary/15 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <PlusCircle className="h-4 w-4" aria-hidden="true" />
                      New Quiz
                    </Link>
                    <Link
                      href="/dashboard"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-[8px] border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <LayoutDashboard className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      Dashboard
                    </Link>
                  </div>
                  {retryError && (
                    <p
                      role="alert"
                      className="mt-3 text-xs font-medium text-destructive"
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
                        buddyLanguage,
                        { buddyMode }
                      )
                    }
                    className={`inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-[8px] px-4 py-2 text-sm font-medium transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer ${
                      autoplayBlocked
                        ? "bg-primary text-on-primary hover:bg-secondary"
                        : "border border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    <Volume2
                      className={`h-4 w-4 shrink-0 ${
                        autoplayBlocked ? "text-on-primary" : "text-primary"
                      }`}
                      aria-hidden="true"
                    />
                    Play {buddyName}&apos;s Closing Remarks
                  </button>
                  {autoplayBlocked && (
                    <p
                      role="status"
                      aria-live="polite"
                      className="text-xs font-medium text-primary"
                    >
                      Tap to hear {buddyName}&apos;s closing remarks.
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Question-by-Question Review */}
            <section aria-label="Question-by-question review" className="space-y-4">
              <h2 className="text-balance text-xl leading-tight font-semibold tracking-[-0.01em] text-foreground">
                Question-by-question review
              </h2>

              {results.attempts.length === 0 ? (
                <div className="rounded-[12px] border border-border bg-card p-6 text-sm text-muted-foreground">
                  No answers recorded yet for this session.
                </div>
              ) : (
                results.attempts.map((attempt, idx) => (
                  <article
                    key={attempt.id}
                    style={{ "--stagger-index": Math.min(idx, 5) } as CSSProperties}
                    className={`animate-list-item rounded-[12px] border border-border bg-card p-5 ${
                      idx >= 3 ? "deferred-review-card" : ""
                    }`}
                  >
                    <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                      <h3 className="w-full min-w-0 flex-1 max-w-none break-words [overflow-wrap:anywhere] text-left text-pretty text-base leading-snug font-medium text-foreground tabular-nums">
                        {attempt.orderIndex + 1}. {attempt.prompt}
                      </h3>
                      <span
                        className={`inline-flex self-start shrink-0 items-center gap-1 rounded-[6px] border px-2.5 py-1 text-xs font-medium tabular-nums ${
                          attempt.isCorrect
                            ? "border-success-border bg-success-surface text-success"
                            : "border-destructive-border bg-destructive-surface text-destructive"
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

                    <div className="mt-3 grid gap-2.5 text-sm sm:grid-cols-2">
                      <div className="min-w-0 rounded-[8px] border border-border bg-background p-3">
                        <span className="text-xs font-normal text-muted-foreground">
                          Your answer
                        </span>
                        <p
                          className={`mt-0.5 break-words [overflow-wrap:anywhere] font-medium ${
                            attempt.isCorrect ? "text-success" : "text-destructive"
                          }`}
                        >
                          {attempt.options[attempt.selectedIndex] ?? "—"}
                        </p>
                      </div>
                      <div className="min-w-0 rounded-[8px] border border-border bg-background p-3">
                        <span className="text-xs font-normal text-muted-foreground">
                          Correct answer
                        </span>
                        <p className="mt-0.5 break-words [overflow-wrap:anywhere] font-medium text-success">
                          {attempt.options[attempt.correctIndex] ?? "—"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 rounded-[8px] border border-border bg-muted/50 p-3.5 text-sm">
                      <p className="w-full max-w-none break-words [overflow-wrap:anywhere] text-left text-pretty leading-relaxed font-normal text-foreground">
                        <span className="font-medium text-primary">Explanation:</span>{" "}
                        {attempt.explanation}
                      </p>
                      <p className="mt-1.5 w-full max-w-none break-words [overflow-wrap:anywhere] text-left text-pretty text-xs leading-relaxed text-muted-foreground">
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
