"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogOut,
  XCircle,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { CornerBuddy } from "@/components/CornerBuddy";
import { Skeleton } from "@/components/Skeleton";
import { useBuddyVoice, unlockBuddyAudio } from "@/hooks/useBuddyVoice";
import {
  BUDDY_NAMES,
  type BuddyCharacter,
  type BuddyLanguage,
  type BuddyMode,
  type BuddyVisualMood,
  type MoodState,
} from "@/lib/frustration";

interface SanitizedQuestion {
  id: string;
  orderIndex: number;
  prompt: string;
  options: string[];
}

interface QuizStateResponse {
  session: {
    id: string;
    deckId: string;
    currentIndex: number;
    frustrationScore: number;
    peakFrustration: number;
    moodState: MoodState;
    wrongCount: number;
    score: number;
    status: string;
  };
  deckTitle: string;
  totalQuestions: number;
  buddyCharacter?: BuddyCharacter;
  buddyMode?: BuddyMode;
  buddyLanguage?: BuddyLanguage;
  currentQuestion: SanitizedQuestion | null;
}

interface AnswerFeedback {
  isCorrect: boolean;
  correctIndex: number;
  selectedIndex: number;
  explanation: string;
  buddyLine: string;
  frustrationScore: number;
  peakFrustration: number;
  moodState: MoodState;
  visualMood: BuddyVisualMood;
  score: number;
  wrongCount: number;
  currentIndex: number;
  isCompleted: boolean;
  nextQuestion: SanitizedQuestion | null;
}

const OPTION_LETTERS = ["A", "B", "C", "D"];

export default function QuizPage() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const sessionId = params.sessionId;

  const [quiz, setQuiz] = useState<QuizStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  const submitLockRef = useRef(false);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [visualMood, setVisualMood] = useState<BuddyVisualMood>("chill");
  const [dialogue, setDialogue] = useState(
    "Alright, eyes on the question. Show me you actually read your notes!"
  );
  const [pendingExitHref, setPendingExitHref] = useState<string | null>(null);

  const { speak, stop, isSpeaking, muted, toggleMute } = useBuddyVoice();

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/quiz/${encodeURIComponent(sessionId)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Unable to load quiz session.");
      }
      const data = (await res.json()) as QuizStateResponse;
      if (data.session.status === "completed" || !data.currentQuestion) {
        router.replace(`/results/${sessionId}`);
        return;
      }
      setQuiz(data);
      setVisualMood(data.session.moodState);
      if (data.buddyLanguage === "tl") {
        setDialogue(
          "Handa ka na ba? Basahin nang mabuti ang tanong at ipakita ang iyong pinag-aralan!"
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load quiz.");
    } finally {
      setLoading(false);
    }
  }, [router, sessionId]);

  useEffect(() => {
    void loadSession();
    return () => stop();
  }, [loadSession, stop]);

  async function handleSelectOption(optionIndex: number) {
    if (!quiz?.currentQuestion || feedback || submitting || loading || submitLockRef.current) {
      return;
    }

    submitLockRef.current = true;
    setPendingIndex(optionIndex);
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/quiz/${encodeURIComponent(sessionId)}/answer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionId: quiz.currentQuestion.id,
            selectedIndex: optionIndex,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as Partial<AnswerFeedback> & {
        buddyCharacter?: BuddyCharacter;
        buddyMode?: BuddyMode;
        buddyLanguage?: BuddyLanguage;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to submit answer.");
      }

      const fullFeedback: AnswerFeedback = {
        isCorrect: Boolean(data.isCorrect),
        correctIndex: data.correctIndex ?? 0,
        selectedIndex: optionIndex,
        explanation: data.explanation ?? "",
        buddyLine: data.buddyLine ?? "",
        frustrationScore: data.frustrationScore ?? 0,
        peakFrustration: data.peakFrustration ?? 0,
        moodState: data.moodState ?? "chill",
        visualMood: data.visualMood ?? "chill",
        score: data.score ?? quiz.session.score,
        wrongCount: data.wrongCount ?? quiz.session.wrongCount,
        currentIndex: data.currentIndex ?? quiz.session.currentIndex + 1,
        isCompleted: Boolean(data.isCompleted),
        nextQuestion: data.nextQuestion ?? null,
      };

      const spokenLine = fullFeedback.buddyLine || fullFeedback.explanation;
      const bubbleDialogue =
        fullFeedback.isCorrect &&
        fullFeedback.buddyLine &&
        fullFeedback.explanation &&
        !fullFeedback.buddyLine.includes(fullFeedback.explanation)
          ? `${fullFeedback.buddyLine} ${fullFeedback.explanation}`
          : spokenLine;
      setFeedback(fullFeedback);
      setVisualMood(fullFeedback.visualMood);
      setDialogue(bubbleDialogue);
      setQuiz((prev) =>
        prev
          ? {
              ...prev,
              session: {
                ...prev.session,
                frustrationScore: fullFeedback.frustrationScore,
                peakFrustration: fullFeedback.peakFrustration,
                moodState: fullFeedback.moodState,
                score: fullFeedback.score,
                wrongCount: fullFeedback.wrongCount,
                status: fullFeedback.isCompleted ? "completed" : "in_progress",
              },
            }
          : prev
      );

      void speak(
        spokenLine,
        fullFeedback.frustrationScore,
        fullFeedback.visualMood,
        data.buddyCharacter ?? quiz.buddyCharacter ?? "pip",
        data.buddyLanguage ?? quiz.buddyLanguage ?? "en"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not grade answer.");
    } finally {
      submitLockRef.current = false;
      setPendingIndex(null);
      setSubmitting(false);
    }
  }

  async function handleNext() {
    if (loading || !feedback) return;
    stop();
    setDialogue("");
    setVisualMood(feedback.moodState);
    if (feedback.isCompleted) {
      unlockBuddyAudio();
      router.push(`/results/${sessionId}`);
      return;
    }
    if (feedback.nextQuestion) {
      const nextQ = feedback.nextQuestion;
      const nextIdx = feedback.currentIndex;
      setQuiz((prev) =>
        prev
          ? {
              ...prev,
              currentQuestion: nextQ,
              session: {
                ...prev.session,
                currentIndex: nextIdx,
              },
            }
          : prev
      );
      setFeedback(null);
      setPendingIndex(null);
      return;
    }
    await loadSession();
    setFeedback(null);
    setPendingIndex(null);
  }

  const frustrationScore = quiz?.session.frustrationScore ?? 0;
  const buddyCharacter: BuddyCharacter = quiz?.buddyCharacter ?? "pip";
  const buddyMode: BuddyMode = quiz?.buddyMode ?? "patient";
  const buddyName = BUDDY_NAMES[buddyCharacter];
  const questionNumber = quiz?.currentQuestion
    ? quiz.currentQuestion.orderIndex + 1
    : 1;
  const totalQuestions = quiz?.totalQuestions ?? 10;
  const isQuizActive = Boolean(
    quiz && quiz.session.status === "in_progress" && !feedback?.isCompleted
  );

  useEffect(() => {
    if (!isQuizActive) return;
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isQuizActive]);

  useEffect(() => {
    if (!pendingExitHref) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPendingExitHref(null);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [pendingExitHref]);

  function handleNavAttempt(
    href: string,
    event: React.MouseEvent<HTMLAnchorElement>
  ) {
    if (!isQuizActive) return;
    event.preventDefault();
    setPendingExitHref(href);
  }

  function handleConfirmExit() {
    if (!pendingExitHref) return;
    const target = pendingExitHref;
    stop();
    setPendingExitHref(null);
    router.push(target);
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background pb-8">
      <AppNav onNavigate={handleNavAttempt} />

      <main className="mx-auto w-full max-w-[1600px] px-4 pt-4 pb-8 sm:px-6 sm:pt-6 lg:px-10">
        <div className="mx-auto w-full max-w-4xl lg:max-w-[1520px] lg:grid lg:grid-cols-[minmax(0,1fr)_460px] lg:gap-8 lg:items-start">
          <div className="min-w-0">
        {loading && !quiz && (
          <div role="status" aria-label="Loading quiz" className="space-y-4">
            <span className="sr-only">Loading your quiz...</span>
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-7 w-48" />
              </div>
              <Skeleton className="h-10 w-24" />
            </div>
            <Skeleton className="h-2.5 w-full rounded-full" />
            <div className="rounded-3xl border border-border bg-card p-4 shadow-md sm:p-6">
              <Skeleton className="h-6 w-11/12" />
              <Skeleton className="mt-2 h-6 w-2/3" />
              <div className="mt-6 space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-2xl" />
                ))}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm font-semibold text-destructive"
          >
            <span>{error}</span>
            <Link
              href="/dashboard"
              className="rounded-xl bg-card px-3 py-2 text-xs font-bold text-foreground"
            >
              Back to Dashboard
            </Link>
          </div>
        )}

        {quiz?.currentQuestion && (
          <div className="space-y-4">
            {/* Quiz Header + Progress */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold tracking-wide text-primary uppercase">
                  {quiz.deckTitle}
                </p>
                <h1 className="text-2xl font-bold text-foreground">
                  Question {questionNumber} of {totalQuestions}
                </h1>
              </div>
              <div className="flex items-center gap-2">
                <div className="rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-bold text-foreground">
                  Score: <span className="text-primary">{quiz.session.score}</span>/
                  {totalQuestions}
                </div>
                {isQuizActive && (
                  <button
                    type="button"
                    onClick={() => setPendingExitHref("/dashboard")}
                    className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground transition-all duration-200 hover:bg-muted hover:text-foreground active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer sm:text-sm"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Exit Quiz</span>
                  </button>
                )}
              </div>
            </div>

            {/* Question Progress Bar */}
            <div
              role="progressbar"
              aria-label="Quiz progress"
              aria-valuemin={1}
              aria-valuemax={totalQuestions}
              aria-valuenow={questionNumber}
              className="h-2.5 w-full overflow-hidden rounded-full bg-border"
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${(questionNumber / totalQuestions) * 100}%` }}
              />
            </div>

            {/* Question Card */}
            <section className="rounded-3xl border border-border bg-card p-4 shadow-md sm:p-6">
              <h2 className="text-left text-pretty text-lg leading-relaxed font-bold text-foreground sm:text-2xl">
                {quiz.currentQuestion.prompt}
              </h2>

              <div className="mt-6 space-y-3">
                {quiz.currentQuestion.options.map((option, idx) => {
                  const isPendingPick = !feedback && pendingIndex === idx;
                  const isPicked = feedback?.selectedIndex === idx;
                  const isRightAnswer = feedback?.correctIndex === idx;

                  let optionState:
                    | "idle"
                    | "checking"
                    | "correct"
                    | "wrong"
                    | "correct-answer"
                    | "muted" = "idle";
                  let buttonClasses =
                    "border-border bg-background text-foreground hover:border-primary/50 hover:bg-muted";
                  let badgeClasses = "bg-card text-primary";

                  if (isPendingPick) {
                    optionState = "checking";
                    buttonClasses =
                      "border-primary bg-primary/10 text-foreground ring-2 ring-primary/25";
                    badgeClasses = "bg-primary text-on-primary";
                  } else if (feedback) {
                    if (isPicked && isRightAnswer) {
                      optionState = "correct";
                      buttonClasses =
                        "border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500/20";
                      badgeClasses = "bg-emerald-600 text-white";
                    } else if (isPicked && !feedback.isCorrect) {
                      optionState = "wrong";
                      buttonClasses =
                        "border-destructive bg-red-50 text-red-950 ring-2 ring-destructive/20";
                      badgeClasses = "bg-destructive text-on-destructive";
                    } else if (isRightAnswer) {
                      optionState = "correct-answer";
                      buttonClasses =
                        "border-emerald-500 bg-emerald-50 text-emerald-950";
                      badgeClasses = "bg-emerald-600 text-white";
                    } else {
                      optionState = "muted";
                      buttonClasses =
                        "border-border bg-background/60 text-muted-foreground opacity-70";
                    }
                  } else if (submitting) {
                    optionState = "muted";
                    buttonClasses =
                      "border-border bg-background/60 text-muted-foreground opacity-70";
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      data-state={optionState}
                      aria-pressed={isPendingPick || isPicked}
                      disabled={Boolean(feedback) || submitting || loading}
                      onClick={() => void handleSelectOption(idx)}
                      className={`flex min-h-14 w-full touch-manipulation items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-base font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                        !feedback && !submitting && !loading
                          ? "cursor-pointer active:scale-[0.98]"
                          : "cursor-default"
                      } ${buttonClasses}`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold shadow-xs transition-colors ${badgeClasses}`}
                        >
                          {OPTION_LETTERS[idx]}
                        </span>
                        <span>{option}</span>
                      </span>

                      <span className="flex shrink-0 items-center gap-2">
                        {isPendingPick && (
                          <Loader2
                            className="h-4 w-4 animate-spin text-primary"
                            aria-hidden="true"
                          />
                        )}
                        {feedback && isPicked && isRightAnswer && (
                          <span className="hidden sm:inline-flex rounded-full bg-emerald-600/15 px-2 py-0.5 text-xs font-bold text-emerald-800">
                            Your answer
                          </span>
                        )}
                        {feedback && isPicked && !feedback.isCorrect && (
                          <span className="hidden sm:inline-flex rounded-full bg-destructive/15 px-2 py-0.5 text-xs font-bold text-red-800">
                            Your answer
                          </span>
                        )}
                        {feedback && !isPicked && isRightAnswer && (
                          <span className="hidden sm:inline-flex rounded-full bg-emerald-600/15 px-2 py-0.5 text-xs font-bold text-emerald-800">
                            Correct
                          </span>
                        )}
                        {feedback && isRightAnswer && (
                          <CheckCircle2
                            className="h-5 w-5 shrink-0 text-emerald-600"
                            aria-label="Correct answer"
                          />
                        )}
                        {feedback && isPicked && !feedback.isCorrect && (
                          <XCircle
                            className="h-5 w-5 shrink-0 text-destructive"
                            aria-label="Wrong answer"
                          />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div aria-live="polite">
                {submitting && (
                  <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-primary">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {buddyName} is checking your answer...
                  </div>
                )}

                {feedback && (
                  <div
                    className={`animate-bubble-in mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 sm:px-5 ${
                      feedback.isCorrect
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-rose-200 bg-rose-50/70"
                    }`}
                  >
                    <p
                      className={`text-sm font-bold ${
                        feedback.isCorrect ? "text-emerald-800" : "text-rose-800"
                      }`}
                    >
                      {feedback.isCorrect
                        ? "Correct! Nice work."
                        : `Not quite! Check ${buddyName}'s explanation.`}
                    </p>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleNext()}
                      className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-sm transition-all duration-200 hover:bg-secondary active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
                    >
                      {feedback.isCompleted ? "See Final Results" : "Next Question"}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* Below question card on mobile, right companion column on lg+ desktop */}
          </div>
          <div className="mt-6 lg:mt-0 lg:min-w-0">
            <CornerBuddy
              mood={visualMood}
              isSpeaking={isSpeaking}
              dialogue={dialogue}
              frustrationScore={frustrationScore}
              muted={muted}
              onToggleMute={toggleMute}
              variant="sidebar"
              character={buddyCharacter}
              buddyMode={buddyMode}
            />
          </div>
        </div>
      </main>

      {pendingExitHref && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setPendingExitHref(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-quiz-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-2xl"
          >
            <h2
              id="leave-quiz-modal-title"
              className="text-lg font-bold text-foreground"
            >
              Leave Quiz?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Your progress (Question {questionNumber} of {totalQuestions}) is
              saved as a draft. You can continue anytime from your Saved Study
              Decks.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingExitHref(null)}
                className="inline-flex min-h-11 touch-manipulation items-center justify-center rounded-xl border border-border bg-background px-4 py-2 text-sm font-bold text-foreground transition-all duration-200 hover:bg-muted active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
              >
                Stay in Quiz
              </button>
              <button
                type="button"
                onClick={handleConfirmExit}
                className="inline-flex min-h-11 touch-manipulation items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary shadow-sm transition-all duration-200 hover:bg-secondary active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
              >
                Save Draft &amp; Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
