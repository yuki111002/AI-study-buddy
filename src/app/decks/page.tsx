"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Layers,
  Loader2,
  Play,
  PlusCircle,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { Skeleton } from "@/components/Skeleton";

interface DecksResponse {
  user: { id: string; name: string; email: string };
  decks: Array<{
    id: string;
    title: string;
    questionCount: number;
    attemptCount: number;
    activeSession?: { id: string; currentIndex: number } | null;
    createdAt: string;
  }>;
}

export default function DecksPage() {
  const router = useRouter();
  const [data, setData] = useState<DecksResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<{
    deckId: string;
    type: "retake" | "regenerate";
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function loadDecks() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/decks", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to load saved decks.");
      }
      setData((await res.json()) as DecksResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load saved decks.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDecks();
  }, []);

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

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav userName={data?.user.name} userEmail={data?.user.email} />

      <main className="mx-auto w-full max-w-[1600px] space-y-5 px-4 pt-4 pb-8 sm:space-y-6 sm:px-6 sm:pt-6 lg:px-10">
        <div className="flex min-w-0 flex-col items-start gap-2">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 py-1 text-sm font-semibold text-primary transition-all duration-200 hover:bg-primary/10 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            Back to Dashboard
          </Link>
          <div className="min-w-0 space-y-1.5">
            <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              <Layers className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" aria-hidden="true" />
              <span className="min-w-0 break-words">All Saved Study Decks</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Continue an in-progress session or retake any saved 10-question deck instantly.
            </p>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mt-6 break-words [overflow-wrap:anywhere] rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
          >
            {actionError}
          </div>
        )}

        {busyAction?.type === "regenerate" && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex items-center gap-2 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm font-semibold text-primary"
          >
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>
              Generating 10 fresh questions from your saved study deck (usually 30–60s)...
            </span>
          </div>
        )}

        {loading && (
          <div
            role="status"
            aria-label="Loading saved study decks"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            <span className="sr-only">Loading your study decks...</span>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
              >
                <div className="space-y-2.5">
                  <Skeleton className="h-5 w-3/4" />
                  <div className="flex gap-3">
                    <Skeleton className="h-3.5 w-20" />
                    <Skeleton className="h-3.5 w-20" />
                    <Skeleton className="h-3.5 w-20" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-11 w-28" />
                  <Skeleton className="h-11 w-24" />
                </div>
              </div>
            ))}
          </div>
        )}

        {error && !loading && (
          <div
            role="alert"
            className="mt-8 flex flex-wrap items-center justify-between gap-4 break-words [overflow-wrap:anywhere] rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-sm font-semibold text-destructive"
          >
            <span className="min-w-0 flex-1">{error}</span>
            <button
              type="button"
              onClick={() => void loadDecks()}
              className="min-h-11 rounded-xl bg-destructive px-4 py-2 text-xs font-bold text-on-destructive transition-all duration-200 active:scale-[0.98] cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {data && !loading && (
          <section aria-label="Saved study decks">
            {data.decks.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card p-8 text-center">
                <p className="text-base font-bold text-foreground">
                  No saved study decks yet
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Create your first 10-question AI quiz from notes or a PDF.
                </p>
                <Link
                  href="/create"
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary transition-all duration-200 hover:bg-secondary active:scale-[0.98]"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  Create Deck
                </Link>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.decks.map((deck) => {
                  const isRetaking =
                    busyAction?.deckId === deck.id &&
                    busyAction.type === "retake";
                  const isRegenerating =
                    busyAction?.deckId === deck.id &&
                    busyAction.type === "regenerate";
                  const createdLabel = new Date(
                    deck.createdAt
                  ).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });

                  return (
                    <li
                      key={deck.id}
                      className="flex min-w-0 max-w-full flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm transition-all duration-200 hover:border-primary/30 hover:shadow-md sm:p-5"
                    >
                      <div className="min-w-0">
                        <h2 className="text-base leading-snug font-bold text-foreground [overflow-wrap:anywhere]">
                          {deck.title}
                        </h2>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                          <span>{deck.questionCount} questions</span>
                          <span>
                            {deck.attemptCount}{" "}
                            {deck.attemptCount === 1 ? "attempt" : "attempts"}
                          </span>
                          <span>{createdLabel}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {deck.activeSession && (
                          <Link
                            href={`/quiz/${deck.activeSession.id}`}
                            className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary shadow-sm transition-all duration-200 hover:bg-secondary active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
                          className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 px-4 py-2 text-xs font-bold text-primary transition-all duration-200 hover:bg-primary/15 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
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
                            className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-xs font-bold text-foreground transition-all duration-200 hover:bg-muted active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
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
        )}
      </main>
    </div>
  );
}
