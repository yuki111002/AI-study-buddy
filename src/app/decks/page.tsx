"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  Loader2,
  Play,
  PlusCircle,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { Skeleton } from "@/components/Skeleton";
import {
  AI_FETCH_TIMEOUT_MS,
  DEFAULT_FETCH_TIMEOUT_MS,
  fetchWithTimeout,
  getFriendlyFetchError,
} from "@/lib/fetch-with-timeout";

const DECKS_SEARCH_STORAGE_KEY = "studybuddy_decks_search";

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

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export default function DecksPage() {
  const router = useRouter();
  const [data, setData] = useState<DecksResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<{
    deckId: string;
    type: "retake" | "regenerate";
  } | null>(null);
  const actionLockRef = useRef(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.sessionStorage?.getItem(DECKS_SEARCH_STORAGE_KEY) ?? "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    try {
      if (searchQuery) {
        window.sessionStorage?.setItem(DECKS_SEARCH_STORAGE_KEY, searchQuery);
      } else {
        window.sessionStorage?.removeItem(DECKS_SEARCH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [searchQuery]);

  async function loadDecks() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithTimeout("/api/decks", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to load saved decks.");
      }
      setData((await res.json()) as DecksResponse);
    } catch (err) {
      setError(getFriendlyFetchError(err, "Unable to load saved decks."));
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
    if (busyAction || actionLockRef.current) return;
    actionLockRef.current = true;
    setBusyAction({ deckId, type });
    setActionError(null);
    try {
      const res = await fetchWithTimeout(
        `/api/decks/${encodeURIComponent(deckId)}/${type}`,
        { method: "POST" },
        type === "regenerate" ? AI_FETCH_TIMEOUT_MS : DEFAULT_FETCH_TIMEOUT_MS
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
        getFriendlyFetchError(err, "Action failed. Please try again.")
      );
      actionLockRef.current = false;
      setBusyAction(null);
    }
  }

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const filteredDecks = data
    ? trimmedQuery
      ? data.decks.filter((deck) =>
          deck.title.toLowerCase().includes(trimmedQuery)
        )
      : data.decks
    : [];

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav userName={data?.user.name} userEmail={data?.user.email} />

      <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 lg:px-10">
        <div className="flex min-w-0 flex-col items-start gap-2">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[8px] px-2 py-1 text-sm font-medium text-muted-foreground transition duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            Dashboard
          </Link>
          <div className="min-w-0 space-y-1">
            <h1 className="text-balance break-words text-[1.75rem] leading-[1.15] font-medium tracking-[-0.01em] text-foreground sm:text-[2rem]">
              Saved study decks
            </h1>
            <p className="max-w-[65ch] text-pretty text-sm leading-relaxed text-muted-foreground">
              Continue an in-progress session or retake any 10-question deck.
            </p>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="animate-bubble-in break-words [overflow-wrap:anywhere] rounded-[8px] border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
          >
            {actionError}
          </div>
        )}

        {busyAction?.type === "regenerate" && (
          <div
            role="status"
            aria-live="polite"
            className="animate-bubble-in flex items-center gap-2 rounded-[8px] border border-primary/20 bg-primary/5 px-4 py-3 text-sm font-medium text-primary"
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
                className="flex min-h-[144px] flex-col justify-between gap-4 rounded-[12px] border border-border bg-card p-5"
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
            className="flex flex-wrap items-center justify-between gap-4 break-words [overflow-wrap:anywhere] rounded-[12px] border border-destructive/30 bg-destructive/10 p-5 text-sm font-medium text-destructive"
          >
            <span className="min-w-0 flex-1">{error}</span>
            <button
              type="button"
              onClick={() => void loadDecks()}
              className="min-h-11 rounded-[8px] bg-destructive px-4 py-2 text-xs font-medium text-on-destructive transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {data && !loading && (
          <section aria-label="Saved study decks">
            {data.decks.length === 0 ? (
              <div className="animate-card-enter rounded-[12px] border border-border bg-card p-8 text-center">
                <p className="text-base font-medium text-foreground">
                  No saved study decks yet
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Create your first 10-question quiz from notes or a PDF.
                </p>
                <Link
                  href="/create"
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-[8px] bg-primary px-4 py-2.5 text-sm font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary active:scale-[0.97]"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  Create deck
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <search className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative w-full max-w-md">
                    <label htmlFor="decks-search" className="sr-only">
                      Filter saved decks by topic
                    </label>
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <input
                      id="decks-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter decks by topic..."
                      className="min-h-11 w-full rounded-[8px] border border-border bg-card py-2 pr-12 pl-10 text-base text-foreground placeholder:text-muted-foreground/75 transition-colors duration-150 ease-out focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                    />
                    {searchQuery.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="absolute top-1/2 right-0 inline-flex h-11 w-11 -translate-y-1/2 touch-manipulation items-center justify-center rounded-[8px] text-muted-foreground transition duration-150 ease-out hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {trimmedQuery && (
                    <p
                      role="status"
                      aria-live="polite"
                      className="text-xs font-medium text-muted-foreground tabular-nums"
                    >
                      Showing {filteredDecks.length} of {data.decks.length}{" "}
                      {data.decks.length === 1 ? "deck" : "decks"}
                    </p>
                  )}
                </search>

                {filteredDecks.length === 0 ? (
                  <div className="animate-card-enter rounded-[12px] border border-border bg-card p-8 text-center">
                    <p className="break-words [overflow-wrap:anywhere] text-sm font-medium text-foreground">
                      No decks match &ldquo;{searchQuery.trim()}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="mt-4 inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-[8px] border border-border bg-background px-4 py-2 text-xs font-medium text-foreground transition duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredDecks.map((deck, idx) => {
                      const isRetaking =
                        busyAction?.deckId === deck.id &&
                        busyAction.type === "retake";
                      const isRegenerating =
                        busyAction?.deckId === deck.id &&
                        busyAction.type === "regenerate";
                      const createdLabel = SHORT_DATE_FORMATTER.format(
                        new Date(deck.createdAt)
                      );

                      return (
                        <li
                          key={deck.id}
                          style={{ "--stagger-index": Math.min(idx, 5) } as CSSProperties}
                          className={`animate-list-item flex min-w-0 max-w-full flex-col justify-between gap-4 rounded-[12px] border border-border bg-card p-5 transition-colors duration-200 ease-out hover:border-primary/35 ${
                            idx >= 6 ? "deferred-list-card" : ""
                          }`}
                        >
                          <div className="min-w-0">
                            <h2 className="text-base leading-snug font-medium text-foreground [overflow-wrap:anywhere]">
                              {deck.title}
                            </h2>
                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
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
                                className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-primary px-3.5 py-2 text-xs font-medium text-on-primary tabular-nums transition duration-150 ease-out hover:bg-secondary active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
                              className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-[8px] border border-primary/25 bg-primary/10 px-3.5 py-2 text-xs font-medium text-primary transition duration-150 ease-out hover:bg-primary/15 enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
                            >
                              {isRetaking ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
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
                                className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-[8px] border border-border bg-background px-3.5 py-2 text-xs font-medium text-foreground transition duration-150 ease-out hover:bg-muted enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
                              >
                                {isRegenerating ? (
                                  <Loader2
                                    className="h-3.5 w-3.5 animate-spin text-primary"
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
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
