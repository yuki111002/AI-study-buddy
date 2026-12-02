"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Check, FileText, Loader2, Upload, X } from "lucide-react";
import { AppNav } from "@/components/AppNav";
import {
  AI_FETCH_TIMEOUT_MS,
  fetchWithTimeout,
  getFriendlyFetchError,
} from "@/lib/fetch-with-timeout";

const MAX_CLIENT_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (fits under Vercel's 4.5 MB request body limit)
const CREATE_DRAFT_STORAGE_KEY = "studybuddy_create_draft";
const GENERATION_STAGES = [
  "Reading your notes...",
  "Crafting 10 questions...",
  "Waking up your study buddy...",
] as const;
const QUIZ_SLOTS = Array.from({ length: 10 }, (_, idx) => idx);

function getStageIndex(elapsedSeconds: number): number {
  if (elapsedSeconds < 4) return 0;
  if (elapsedSeconds < 16) return 1;
  return 2;
}

function readCreateDraft(): { topic?: string; notes?: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage?.getItem(CREATE_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { topic?: unknown; notes?: unknown };
    return {
      topic: typeof parsed.topic === "string" ? parsed.topic : undefined,
      notes: typeof parsed.notes === "string" ? parsed.notes : undefined,
    };
  } catch {
    return null;
  }
}

function writeCreateDraft(topic: string, notes: string): void {
  if (typeof window === "undefined") return;
  try {
    if (!topic.trim() && !notes.trim()) {
      window.sessionStorage?.removeItem(CREATE_DRAFT_STORAGE_KEY);
    } else {
      window.sessionStorage?.setItem(
        CREATE_DRAFT_STORAGE_KEY,
        JSON.stringify({ topic, notes })
      );
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function CreateQuizContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const submitLockRef = useRef(false);
  const queryTopic = searchParams.get("topic");

  const [topic, setTopic] = useState(() => {
    if (queryTopic) return queryTopic;
    return readCreateDraft()?.topic ?? "";
  });
  const [notes, setNotes] = useState(() => readCreateDraft()?.notes ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    writeCreateDraft(topic, notes);
  }, [topic, notes]);

  useEffect(() => {
    if (!generating) return;
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [generating]);

  useEffect(() => {
    if (!generating) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [generating]);

  const activeStageIndex = getStageIndex(elapsedSeconds);
  const activeStageLabel = GENERATION_STAGES[activeStageIndex];
  const hasSource = notes.trim().length > 0 || file !== null;

  function handleFileChange(nextFile: File | null) {
    setError(null);
    if (!nextFile) {
      setFile(null);
      return;
    }
    const lower = nextFile.name.toLowerCase();
    if (!lower.endsWith(".txt") && !lower.endsWith(".pdf")) {
      setError("Only .txt or .pdf files are supported.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (nextFile.size > MAX_CLIENT_UPLOAD_BYTES) {
      setError("File exceeds the 4 MB upload limit.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setFile(nextFile);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (generating || submitLockRef.current) return;
    setError(null);

    if (!notes.trim() && !file) {
      setError("Paste study notes or attach a .txt/.pdf file to generate your quiz.");
      return;
    }

    if (file && file.size > MAX_CLIENT_UPLOAD_BYTES) {
      setError("File exceeds the 4 MB upload limit.");
      return;
    }

    submitLockRef.current = true;
    setElapsedSeconds(0);
    setGenerating(true);
    try {
      const formData = new FormData();
      formData.set("topic", topic.trim());
      formData.set("notes", notes);
      if (file) {
        formData.set("file", file);
      }

      const res = await fetchWithTimeout(
        "/api/quiz/generate",
        {
          method: "POST",
          body: formData,
        },
        AI_FETCH_TIMEOUT_MS
      );
      const data = (await res.json().catch(() => ({}))) as {
        sessionId?: string;
        error?: string;
      };

      if (!res.ok || !data.sessionId) {
        if (res.status === 413) {
          setError("Uploaded file is too large (max 4 MB).");
        } else {
          setError(data.error ?? "Failed to generate quiz. Check your AI API key.");
        }
        return;
      }

      writeCreateDraft("", "");
      router.push(`/quiz/${data.sessionId}`);
    } catch (err) {
      setError(
        getFriendlyFetchError(
          err,
          "Network error while generating quiz. Please try again."
        )
      );
    } finally {
      submitLockRef.current = false;
      setGenerating(false);
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav />

      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 lg:px-8">
        <div className="overflow-hidden rounded-[12px] border border-border bg-card">
          <div
            aria-hidden="true"
            className="grid grid-cols-10 gap-1 border-b border-border bg-muted/50 px-6 py-3 sm:px-8"
          >
            {QUIZ_SLOTS.map((slot) => (
              <span
                key={slot}
                className={`h-1 rounded-[2px] transition-colors duration-200 ease-out ${
                  generating
                    ? slot <= activeStageIndex * 3 + 2
                      ? "bg-primary"
                      : "bg-border"
                    : slot === 0
                      ? "bg-primary"
                      : slot === 1 && hasSource
                        ? "bg-primary/60"
                        : "bg-border"
                }`}
              />
            ))}
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="text-balance text-[1.75rem] leading-[1.15] font-medium tracking-[-0.01em] text-foreground">
                Create a new quiz
              </h1>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                10 questions
              </span>
            </div>
            <p className="mt-2 max-w-[65ch] text-pretty text-sm leading-relaxed text-muted-foreground">
              Add a topic and paste study notes or attach a <code>.txt</code> /{" "}
              <code>.pdf</code> file (up to 4 MB).
            </p>

            {error && (
              <div
                role="alert"
                className="animate-bubble-in mt-5 break-words [overflow-wrap:anywhere] rounded-[8px] border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm font-medium text-destructive"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="quiz-topic"
                  className="mb-2 block text-sm font-medium text-foreground"
                >
                  Topic Title
                </label>
                <input
                  id="quiz-topic"
                  type="text"
                  maxLength={120}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Cellular Respiration, TCP/IP Networking, Philippine History"
                  className="min-h-11 w-full rounded-[8px] border border-border bg-background px-3 py-2 text-base font-normal text-foreground placeholder:text-muted-foreground/70 transition-colors duration-150 ease-out focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                />
              </div>

              <div>
                <label
                  htmlFor="quiz-notes"
                  className="mb-2 block text-sm font-medium text-foreground"
                >
                  Paste Study Notes
                </label>
                <textarea
                  id="quiz-notes"
                  rows={7}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Paste lecture summary, definitions, or reviewer text..."
                  className="auto-size-textarea w-full rounded-[8px] border border-border bg-background px-3 py-2.5 text-base leading-relaxed font-normal text-foreground placeholder:text-muted-foreground/70 transition-colors duration-150 ease-out focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                />
              </div>

              <div>
                <span className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm font-medium text-foreground">
                  <span>Or upload study file</span>
                  <span className="whitespace-nowrap text-xs font-normal text-muted-foreground">
                    (.txt or .pdf, max 4 MB)
                  </span>
                </span>
                <input
                  ref={fileInputRef}
                  id="quiz-file"
                  type="file"
                  accept=".txt,.pdf,text/plain,application/pdf"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />

                {file ? (
                  <div className="flex items-center justify-between gap-3 rounded-[8px] border border-primary/35 bg-primary/5 p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span className="truncate text-sm font-medium text-foreground">
                        {file.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove uploaded file"
                      onClick={() => {
                        setFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="inline-flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-[6px] text-muted-foreground transition duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <label
                    htmlFor="quiz-file"
                    className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[8px] border border-border bg-background px-4 py-5 text-center transition duration-150 ease-out hover:border-primary/50 hover:bg-muted/50 active:scale-[0.99]"
                  >
                    <Upload className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                    <span className="text-sm font-medium text-foreground">
                      Choose a .txt or .pdf file
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Parsed in memory on the server — never stored on disk
                    </span>
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={generating}
                className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-[8px] bg-primary px-4 py-3 text-sm font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:cursor-wait disabled:opacity-80"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{activeStageLabel}</span>
                    <span className="ml-1 rounded-[6px] bg-white/20 px-2 py-0.5 text-xs font-medium tabular-nums">
                      {elapsedSeconds}s
                    </span>
                  </>
                ) : (
                  <span>Generate 10-Question Quiz</span>
                )}
              </button>

              {generating && (
                <div
                  role="status"
                  aria-live="polite"
                  className="animate-bubble-in rounded-[8px] border border-border bg-background p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-foreground">
                    <span>{activeStageLabel}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {elapsedSeconds}s elapsed
                    </span>
                  </div>
                  <p className="mt-1 text-pretty text-xs leading-relaxed text-muted-foreground">
                    This usually takes around{" "}
                    <span className="whitespace-nowrap">30 to 60 seconds...</span>
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-[2px] bg-border">
                    <div
                      className="h-full w-full origin-left rounded-[2px] bg-primary transition-transform duration-300 ease-in-out"
                      style={{
                        transform: `scaleX(${Math.min(0.94, 0.14 + (elapsedSeconds / 45) * 0.78)})`,
                      }}
                    />
                  </div>
                  <ol className="mt-3 space-y-1.5 text-xs">
                    {GENERATION_STAGES.map((stage, idx) => {
                      const isDone = idx < activeStageIndex;
                      const isCurrent = idx === activeStageIndex;
                      return (
                        <li
                          key={stage}
                          className={`flex items-center gap-2 font-medium ${
                            isCurrent
                              ? "text-foreground"
                              : isDone
                                ? "text-success"
                                : "text-muted-foreground"
                          }`}
                        >
                          {isDone ? (
                            <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                          ) : isCurrent ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin text-primary"
                              aria-hidden="true"
                            />
                          ) : (
                            <span
                              className="mx-[3px] inline-block h-2 w-2 rounded-full bg-border"
                              aria-hidden="true"
                            />
                          )}
                          <span>{stage}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function CreateQuizPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Loading...
        </div>
      }
    >
      <CreateQuizContent />
    </Suspense>
  );
}
