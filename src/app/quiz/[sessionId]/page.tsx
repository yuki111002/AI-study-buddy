"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogOut,
  XCircle,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { CornerBuddy } from "@/components/CornerBuddy";
import { Modal } from "@/components/Modal";
import { Skeleton } from "@/components/Skeleton";
import { useBuddyVoice, unlockBuddyAudio } from "@/hooks/useBuddyVoice";
import {
  fetchWithTimeout,
  getFriendlyFetchError,
} from "@/lib/fetch-with-timeout";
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

function isPhoneViewport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(max-width: 767px)").matches
  );
}

function getScrollBehavior(): ScrollBehavior {
  return typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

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
  const nextLockRef = useRef(false);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [visualMood, setVisualMood] = useState<BuddyVisualMood>("chill");
  const [dialogue, setDialogue] = useState(
    "Alright, eyes on the question. Show me you actually read your notes!"
  );
  const [pendingExitHref, setPendingExitHref] = useState<string | null>(null);
  const [exitOrigin, setExitOrigin] = useState<"origin-top" | "origin-top-right">(
    "origin-top"
  );
  const [closingExitModal, setClosingExitModal] = useState(false);
  const exitCloseTimerRef = useRef<number | null>(null);
  const stayInQuizBtnRef = useRef<HTMLButtonElement | null>(null);
  const buddySectionRef = useRef<HTMLDivElement | null>(null);

  const openExitModal = useCallback(
    (href: string, origin: "origin-top" | "origin-top-right") => {
      if (exitCloseTimerRef.current !== null) {
        window.clearTimeout(exitCloseTimerRef.current);
        exitCloseTimerRef.current = null;
      }
      setClosingExitModal(false);
      setExitOrigin(origin);
      setPendingExitHref(href);
    },
    []
  );

  const closeExitModal = useCallback(() => {
    if (!pendingExitHref) return;
    setPendingExitHref(null);
    setClosingExitModal(true);
    if (exitCloseTimerRef.current !== null) {
      window.clearTimeout(exitCloseTimerRef.current);
    }
    exitCloseTimerRef.current = window.setTimeout(() => {
      setClosingExitModal(false);
      exitCloseTimerRef.current = null;
    }, 160);
  }, [pendingExitHref]);

  useEffect(() => {
    return () => {
      if (exitCloseTimerRef.current !== null) {
        window.clearTimeout(exitCloseTimerRef.current);
      }
    };
  }, []);

  const { speak, stop, isSpeaking, muted, toggleMute } = useBuddyVoice();
  const stopVoiceRef = useRef(stop);
  stopVoiceRef.current = stop;

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithTimeout(
        `/api/quiz/${encodeURIComponent(sessionId)}`,
        {
          cache: "no-store",
        }
      );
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
      setError(getFriendlyFetchError(err, "Failed to load quiz."));
    } finally {
      setLoading(false);
    }
  }, [router, sessionId]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        void loadSession();
      }
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [loadSession]);

  useEffect(() => {
    return () => {
      stopVoiceRef.current();
    };
  }, []);

  useEffect(() => {
    if (!feedback || !isPhoneViewport()) return;
    buddySectionRef.current?.scrollIntoView({
      behavior: getScrollBehavior(),
      block: "center",
    });
  }, [feedback]);

  async function handleSelectOption(optionIndex: number) {
    if (!quiz?.currentQuestion || feedback || submitting || loading || submitLockRef.current) {
      return;
    }

    unlockBuddyAudio();
    submitLockRef.current = true;
    setPendingIndex(optionIndex);
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetchWithTimeout(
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
        data.buddyLanguage ?? quiz.buddyLanguage ?? "en",
        { buddyMode: data.buddyMode ?? quiz.buddyMode ?? "patient" }
      );
    } catch (err) {
      setError(getFriendlyFetchError(err, "Could not grade answer."));
    } finally {
      submitLockRef.current = false;
      setPendingIndex(null);
      setSubmitting(false);
    }
  }

  async function handleNext() {
    if (loading || !feedback || nextLockRef.current) return;
    nextLockRef.current = true;
    try {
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
        if (isPhoneViewport()) {
          window.requestAnimationFrame(() => {
            window.scrollTo({ top: 0, behavior: getScrollBehavior() });
            document.documentElement.scrollTop = 0;
          });
        }
        return;
      }
      await loadSession();
      setFeedback(null);
      setPendingIndex(null);
      if (isPhoneViewport()) {
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: 0, behavior: getScrollBehavior() });
          document.documentElement.scrollTop = 0;
        });
      }
    } finally {
      nextLockRef.current = false;
    }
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
  const progressSlots = Array.from({ length: totalQuestions }, (_, idx) => idx);

  useEffect(() => {
    if (!isQuizActive) return;
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isQuizActive]);

  function handleNavAttempt(
    href: string,
    event: React.MouseEvent<HTMLAnchorElement>
  ) {
    if (!isQuizActive) return;
    event.preventDefault();
    openExitModal(href, "origin-top");
  }

  function handleConfirmExit() {
    if (!pendingExitHref) return;
    const target = pendingExitHref;
    stop();
    setClosingExitModal(false);
    setPendingExitHref(null);
    router.push(target);
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav onNavigate={handleNavAttempt} />

      <main className="mx-auto w-full max-w-[1600px] px-4 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 lg:px-10">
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
                  <Skeleton className="h-11 w-28" />
                </div>
                <div className="rounded-[12px] border border-border bg-card p-5 sm:p-6">
                  <Skeleton className="h-6 w-11/12" />
                  <Skeleton className="mt-2 h-6 w-2/3" />
                  <div className="mt-6 space-y-3">
                    {[0, 1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-14 w-full rounded-[8px]" />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-6 flex flex-wrap items-center justify-between gap-3 break-words [overflow-wrap:anywhere] rounded-[12px] border border-destructive/30 bg-destructive/10 p-4 text-sm font-medium text-destructive"
              >
                <span className="min-w-0 flex-1">{error}</span>
                <div className="flex flex-wrap items-center gap-2">
                  {!quiz && (
                    <button
                      type="button"
                      onClick={() => void loadSession()}
                      className="inline-flex min-h-11 items-center rounded-[8px] bg-destructive px-3.5 py-2 text-xs font-medium text-on-destructive transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                  <Link
                    href="/dashboard"
                    className="inline-flex min-h-11 items-center rounded-[8px] border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground transition duration-150 ease-out hover:bg-muted active:scale-[0.97]"
                  >
                    Back to Dashboard
                  </Link>
                </div>
              </div>
            )}

            {quiz?.currentQuestion && (
              <div className="space-y-4">
                {/* Quiz Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words [overflow-wrap:anywhere] text-xs font-medium text-muted-foreground">
                      {quiz.deckTitle}
                    </p>
                    <h1 className="mt-0.5 text-balance text-2xl leading-tight font-medium tracking-[-0.01em] text-foreground tabular-nums sm:text-[1.75rem]">
                      Question {questionNumber} of {totalQuestions}
                    </h1>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex min-h-11 items-center rounded-[8px] border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground tabular-nums">
                      Score:{" "}
                      <span className="ml-1 text-primary">{quiz.session.score}</span>/
                      {totalQuestions}
                    </div>
                    {isQuizActive && (
                      <button
                        type="button"
                        onClick={() => openExitModal("/dashboard", "origin-top-right")}
                        className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground transition duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer sm:text-sm"
                      >
                        <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Exit Quiz</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Question Sheet */}
                <section className="animate-card-enter overflow-hidden rounded-[12px] border border-border bg-card">
                  {/* 10-question progress strip */}
                  <div
                    role="progressbar"
                    aria-label="Quiz progress"
                    aria-valuemin={1}
                    aria-valuemax={totalQuestions}
                    aria-valuenow={questionNumber}
                    className="grid grid-cols-10 gap-1 border-b border-border bg-muted/50 px-5 py-3 sm:px-6"
                  >
                    {progressSlots.map((slot) => {
                      const isCurrent = slot === questionNumber - 1;
                      const isPast = slot < questionNumber - 1;
                      return (
                        <span
                          key={slot}
                          className={`h-1 rounded-[2px] transition-colors duration-200 ease-out ${
                            isCurrent
                              ? feedback
                                ? feedback.isCorrect
                                  ? "bg-success"
                                  : "bg-destructive"
                                : "bg-primary"
                              : isPast
                                ? "bg-primary/45"
                                : "bg-border"
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="p-5 sm:p-6">
                    <h2
                      key={quiz.currentQuestion.id}
                      className="animate-card-enter max-w-[65ch] break-words [overflow-wrap:anywhere] text-left text-pretty text-lg leading-relaxed font-medium text-foreground sm:text-2xl"
                    >
                      {quiz.currentQuestion.prompt}
                    </h2>

                    <div className="mt-6 space-y-2.5">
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
                        let badgeClasses = "bg-card text-muted-foreground border border-border";

                        if (isPendingPick) {
                          optionState = "checking";
                          buttonClasses =
                            "border-primary bg-primary/10 text-foreground ring-1 ring-primary/30";
                          badgeClasses = "bg-primary text-on-primary border border-primary";
                        } else if (feedback) {
                          if (isPicked && isRightAnswer) {
                            optionState = "correct";
                            buttonClasses =
                              "border-success bg-success-surface text-foreground ring-1 ring-success/30";
                            badgeClasses = "bg-success text-on-success border border-success";
                          } else if (isPicked && !feedback.isCorrect) {
                            optionState = "wrong";
                            buttonClasses =
                              "border-destructive bg-destructive-surface text-foreground ring-1 ring-destructive/30";
                            badgeClasses = "bg-destructive text-on-destructive border border-destructive";
                          } else if (isRightAnswer) {
                            optionState = "correct-answer";
                            buttonClasses =
                              "border-success bg-success-surface text-foreground";
                            badgeClasses = "bg-success text-on-success border border-success";
                          } else {
                            optionState = "muted";
                            buttonClasses =
                              "border-border bg-background/60 text-muted-foreground opacity-65";
                          }
                        } else if (submitting) {
                          optionState = "muted";
                          buttonClasses =
                            "border-border bg-background/60 text-muted-foreground opacity-65";
                        }

                        const optionMotionClass =
                          optionState === "correct"
                            ? "animate-success-pulse"
                            : optionState === "wrong"
                              ? "animate-error-shake"
                              : !feedback
                                ? "animate-list-item"
                                : "";

                        return (
                          <button
                            key={`${quiz.currentQuestion?.id ?? questionNumber}-${idx}`}
                            type="button"
                            data-state={optionState}
                            aria-pressed={isPendingPick || isPicked}
                            disabled={Boolean(feedback) || submitting || loading}
                            onClick={() => void handleSelectOption(idx)}
                            style={{ "--stagger-index": idx } as CSSProperties}
                            className={`${optionMotionClass} flex min-h-14 w-full touch-manipulation items-center justify-between gap-3 rounded-[8px] border px-4 py-3 text-left text-base font-normal transition duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                              !feedback && !submitting && !loading
                                ? "cursor-pointer active:scale-[0.97]"
                                : "cursor-default"
                            } ${buttonClasses}`}
                          >
                            <span className="flex min-w-0 flex-1 items-center gap-3">
                              <span
                                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-xs font-medium tabular-nums transition-colors duration-200 ease-out ${badgeClasses}`}
                              >
                                {OPTION_LETTERS[idx]}
                              </span>
                              <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                                {option}
                              </span>
                            </span>

                            <span className="flex shrink-0 items-center gap-2">
                              {isPendingPick && (
                                <Loader2
                                  className="h-4 w-4 animate-spin text-primary"
                                  aria-hidden="true"
                                />
                              )}
                              {feedback && isPicked && isRightAnswer && (
                                <span className="animate-bubble-in hidden sm:inline-flex rounded-[6px] border border-success-border bg-card/80 px-2 py-0.5 text-xs font-medium text-success">
                                  Your answer
                                </span>
                              )}
                              {feedback && isPicked && !feedback.isCorrect && (
                                <span className="animate-bubble-in hidden sm:inline-flex rounded-[6px] border border-destructive-border bg-card/80 px-2 py-0.5 text-xs font-medium text-destructive">
                                  Your answer
                                </span>
                              )}
                              {feedback && !isPicked && isRightAnswer && (
                                <span className="animate-bubble-in hidden sm:inline-flex rounded-[6px] border border-success-border bg-card/80 px-2 py-0.5 text-xs font-medium text-success">
                                  Correct
                                </span>
                              )}
                              {feedback && isRightAnswer && (
                                <CheckCircle2
                                  className="animate-icon-swap h-5 w-5 shrink-0 text-success"
                                  aria-label="Correct answer"
                                />
                              )}
                              {feedback && isPicked && !feedback.isCorrect && (
                                <XCircle
                                  className="animate-icon-swap h-5 w-5 shrink-0 text-destructive"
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
                        <div className="animate-bubble-in mt-5 flex items-center gap-2 text-sm font-medium text-primary">
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          {buddyName} is checking your answer...
                        </div>
                      )}

                      {feedback && (
                        <div
                          className={`mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border px-4 py-3 sm:px-5 ${
                            feedback.isCorrect
                              ? "animate-success-pulse-in border-success-border bg-success-surface"
                              : "animate-bubble-in border-destructive-border bg-destructive-surface"
                          }`}
                        >
                          <p
                            className={`inline-flex items-center gap-2 text-sm font-medium ${
                              feedback.isCorrect ? "text-success" : "text-destructive"
                            }`}
                          >
                            {feedback.isCorrect && (
                              <CheckCircle2
                                className="animate-icon-swap h-4 w-4 shrink-0 text-success"
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              {feedback.isCorrect
                                ? "Correct! Nice work."
                                : `Not quite! Check ${buddyName}'s explanation.`}
                            </span>
                          </p>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => void handleNext()}
                            className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-[8px] bg-primary px-4 py-2.5 text-sm font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {feedback.isCompleted ? "See Final Results" : "Next Question"}
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              </div>
            )}
          </div>

          {/* Below question card on mobile, right companion column on lg+ desktop */}
          <div ref={buddySectionRef} className="mt-6 lg:mt-0 lg:min-w-0">
            {quiz ? (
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
            ) : loading ? (
              <aside
                aria-label="Loading study buddy"
                className="relative flex w-full flex-col items-stretch gap-2 lg:sticky lg:top-24 lg:flex-col-reverse lg:items-center lg:gap-5 lg:rounded-[12px] lg:border lg:border-border lg:bg-card lg:p-6"
              >
                <div className="w-full rounded-2xl border-2 border-border bg-card p-3.5 shadow-lg lg:border lg:bg-background/80 lg:p-4 lg:shadow-xs">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <Skeleton className="h-5 w-24 rounded-full" />
                    <div className="flex items-center gap-1.5">
                      <Skeleton className="h-11 w-11 rounded-xl" />
                      <Skeleton className="h-11 w-11 rounded-xl" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                  </div>
                </div>

                <Skeleton className="h-[108px] w-[108px] shrink-0 self-end rounded-full lg:h-[176px] lg:w-[176px] lg:self-center" />
              </aside>
            ) : null}
          </div>
        </div>
      </main>

      <Modal
        open={Boolean(pendingExitHref)}
        closing={closingExitModal}
        onClose={closeExitModal}
        ariaLabelledBy="leave-quiz-modal-title"
        initialFocusRef={stayInQuizBtnRef}
        panelClassName={`max-w-md ${exitOrigin}`}
      >
        <h2
          id="leave-quiz-modal-title"
          className="text-lg font-semibold tracking-[-0.01em] text-foreground"
        >
          Leave Quiz?
        </h2>
        <p className="mt-2 max-w-[65ch] text-pretty text-sm leading-relaxed text-muted-foreground tabular-nums">
          Your progress (Question {questionNumber} of {totalQuestions}) is
          saved as a draft. You can continue anytime from your Saved Study
          Decks.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <button
            ref={stayInQuizBtnRef}
            type="button"
            onClick={closeExitModal}
            className="inline-flex min-h-11 touch-manipulation items-center justify-center rounded-[8px] border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
          >
            Stay in Quiz
          </button>
          <button
            type="button"
            onClick={handleConfirmExit}
            className="inline-flex min-h-11 touch-manipulation items-center justify-center rounded-[8px] bg-primary px-4 py-2 text-sm font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
          >
            Save Draft &amp; Exit
          </button>
        </div>
      </Modal>
    </div>
  );
}
