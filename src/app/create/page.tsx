"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Check, FileText, Loader2, Sparkles, Upload, X } from "lucide-react";
import { AppNav } from "@/components/AppNav";

const MAX_CLIENT_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (fits under Vercel's 4.5 MB request body limit)
const GENERATION_STAGES = [
  "Reading your notes...",
  "Crafting 10 questions...",
  "Waking up your study buddy...",
] as const;

function getStageIndex(elapsedSeconds: number): number {
  if (elapsedSeconds < 4) return 0;
  if (elapsedSeconds < 16) return 1;
  return 2;
}

function CreateQuizContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [topic, setTopic] = useState(searchParams.get("topic") ?? "");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!generating) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [generating]);

  const activeStageIndex = getStageIndex(elapsedSeconds);
  const activeStageLabel = GENERATION_STAGES[activeStageIndex];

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
    setError(null);

    if (!notes.trim() && !file) {
      setError("Paste study notes or attach a .txt/.pdf file to generate your quiz.");
      return;
    }

    if (file && file.size > MAX_CLIENT_UPLOAD_BYTES) {
      setError("File exceeds the 4 MB upload limit.");
      return;
    }

    setElapsedSeconds(0);
    setGenerating(true);
    try {
      const formData = new FormData();
      formData.set("topic", topic.trim());
      formData.set("notes", notes);
      if (file) {
        formData.set("file", file);
      }

      const res = await fetch("/api/quiz/generate", {
        method: "POST",
        body: formData,
      });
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

      router.push(`/quiz/${data.sessionId}`);
    } catch {
      setError("Network error while generating quiz. Please try again.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav />

      <main className="mx-auto w-full max-w-5xl px-4 pt-4 pb-8 sm:px-6 sm:pt-6 lg:px-10">
        <div className="rounded-3xl border border-border bg-card p-4 shadow-xl sm:p-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            10-Question Pilot
          </span>
          <h1 className="mt-3 text-3xl font-bold text-foreground">
            Create a New AI Quiz
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter a topic and paste study notes or upload a <code>.txt</code> /{" "}
            <code>.pdf</code> file (up to 4 MB). We&apos;ll generate exactly 10
            multiple-choice questions and start your session.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 break-words [overflow-wrap:anywhere] rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="quiz-topic"
                className="mb-1.5 block text-sm font-bold text-foreground"
              >
                Topic Title
              </label>
              <input
                id="quiz-topic"
                type="text"
                maxLength={120}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Cellular Respiration, TCP/IP Networking, Philippine History"
                className="min-h-11 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            <div>
              <label
                htmlFor="quiz-notes"
                className="mb-1.5 block text-sm font-bold text-foreground"
              >
                Paste Study Notes
              </label>
              <textarea
                id="quiz-notes"
                rows={7}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Paste your lecture summary, bullet points, definitions, or reviewer text here..."
                className="w-full rounded-xl border border-border bg-background px-3.5 py-3 text-base leading-relaxed text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            <div>
              <span className="mb-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-sm font-bold text-foreground">
                <span>Or Upload Study File</span>
                <span className="whitespace-nowrap text-xs font-semibold text-muted-foreground">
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
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText
                      className="h-5 w-5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-bold text-foreground">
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
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="quiz-file"
                  className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-border bg-muted/50 px-4 py-5 text-center transition hover:border-primary/50 hover:bg-muted"
                >
                  <Upload className="h-6 w-6 text-primary" aria-hidden="true" />
                  <span className="text-sm font-bold text-foreground">
                    Click to choose a .txt or .pdf file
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
              className="inline-flex min-h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-base font-bold text-on-primary shadow-md transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:cursor-wait disabled:opacity-80"
            >
              {generating ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span>{activeStageLabel}</span>
                  <span className="ml-1 rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold tabular-nums">
                    {elapsedSeconds}s
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                  Generate 10-Question Quiz
                </>
              )}
            </button>

            {generating && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl border border-primary/20 bg-primary/5 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-primary">
                  <span>{activeStageLabel}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {elapsedSeconds}s elapsed
                  </span>
                </div>
                <p className="mt-1 text-pretty text-xs leading-relaxed font-medium text-muted-foreground">
                  This usually takes around{" "}
                  <span className="whitespace-nowrap">30 to 60 seconds...</span>
                </p>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-primary/15">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
                    style={{
                      width: `${Math.min(94, 14 + Math.round((elapsedSeconds / 45) * 78))}%`,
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
                        className={`flex items-center gap-2 ${
                          isCurrent
                            ? "font-bold text-foreground"
                            : isDone
                              ? "font-semibold text-emerald-700"
                              : "text-muted-foreground"
                        }`}
                      >
                        {isDone ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        ) : isCurrent ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin text-primary"
                            aria-hidden="true"
                          />
                        ) : (
                          <span
                            className="inline-block h-2 w-2 rounded-full bg-border mx-[3px]"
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
      </main>
    </div>
  );
}

export default function CreateQuizPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
          Loading...
        </div>
      }
    >
      <CreateQuizContent />
    </Suspense>
  );
}
