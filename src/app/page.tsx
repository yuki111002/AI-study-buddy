"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { CornerBuddy } from "@/components/CornerBuddy";
import { useBuddyVoice } from "@/hooks/useBuddyVoice";
import type { BuddyVisualMood } from "@/lib/frustration";

const PREVIEW_MOODS: Array<{
  mood: BuddyVisualMood;
  score: number;
  label: string;
  line: string;
}> = [
  {
    mood: "chill",
    score: 0,
    label: "Chill",
    line: "Paste your notes and let's knock out 10 quick questions. Easy!",
  },
  {
    mood: "annoyed",
    score: 25,
    label: "Annoyed",
    line: "Wait... we literally just read that line two minutes ago!",
  },
  {
    mood: "stressed",
    score: 45,
    label: "Stressed",
    line: "Okay, deep breaths — please get the next one right!",
  },
  {
    mood: "frustrated",
    score: 65,
    label: "Frustrated",
    line: "Seriously?! You're trying to give your study spirit gray hair!",
  },
  {
    mood: "meltdown",
    score: 90,
    label: "Meltdown",
    line: "MAYDAY! Open the textbook before I evaporate!",
  },
  {
    mood: "happy",
    score: 10,
    label: "Hyped",
    line: "Boom! Nailed it — keep that streak going!",
  },
];

const QUIZ_SLOTS = Array.from({ length: 10 }, (_, idx) => idx);

export default function LandingPage() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { speak, isSpeaking, muted, toggleMute } = useBuddyVoice();
  const preview = PREVIEW_MOODS[selectedIndex];

  function handlePreviewMood(idx: number) {
    setSelectedIndex(idx);
    const next = PREVIEW_MOODS[idx];
    void speak(next.line, next.score, next.mood);
  }

  const litSlots = Math.max(1, Math.min(10, Math.round(preview.score / 10) || 1));

  return (
    <div className="study-sheet-surface min-h-dvh text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:gap-5 sm:px-8 lg:px-12">
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center text-[15px] leading-none font-semibold tracking-normal text-foreground transition-colors duration-150 ease-out hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            StudyBuddy
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/auth"
              className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-[8px] px-3 py-2 text-sm font-medium text-muted-foreground transition duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3.5"
            >
              Sign in
            </Link>
            <Link
              href="/auth?mode=register"
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-primary px-3.5 py-2 text-sm font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-4"
            >
              <span>Get started</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 pt-12 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-8 sm:pt-20 lg:px-12">
        <section className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-6 lg:col-span-7">
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              10-question study sheets · English &amp; Tagalog voice
            </p>
            <h1 className="text-balance text-[36px] leading-[1.08] font-medium tracking-[-0.022em] text-foreground sm:text-[52px]">
              Quiz your notes before your study buddy loses it.
            </h1>
            <p className="max-w-[65ch] text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              Paste lecture notes or upload a <code>.txt</code> or{" "}
              <code>.pdf</code> file. StudyBuddy builds a 10-question quiz sheet
              while Pip, Nanay, or Tatay tracks your misses and reacts out loud.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/auth?mode=register"
                className="inline-flex min-h-12 items-center gap-2 rounded-[8px] bg-primary px-5 py-3 text-sm font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-base"
              >
                <span>Start a 10-question quiz</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                href="/auth"
                className="inline-flex min-h-12 items-center whitespace-nowrap rounded-[8px] border border-border bg-card px-5 py-3 text-sm font-medium text-foreground transition duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-base"
              >
                Sign in
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-[12px] border border-border bg-card lg:col-span-5">
            <div
              aria-hidden="true"
              className="grid grid-cols-10 gap-1 border-b border-border bg-muted/50 px-5 py-3 sm:px-6"
            >
              {QUIZ_SLOTS.map((slot) => (
                <span
                  key={slot}
                  className={`h-1 rounded-[2px] transition-colors duration-200 ease-out ${
                    slot < litSlots
                      ? preview.mood === "meltdown" || preview.mood === "frustrated"
                        ? "bg-destructive"
                        : "bg-primary"
                      : "bg-border"
                  }`}
                />
              ))}
            </div>

            <div className="flex flex-col gap-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-foreground">
                  Pip · Live mood preview
                </p>
                <span className="text-xs font-medium text-muted-foreground">
                  Select a mood to hear Pip
                </span>
              </div>

              <div className="flex justify-center py-1">
                <CornerBuddy
                  mood={preview.mood}
                  isSpeaking={isSpeaking}
                  dialogue={preview.line}
                  frustrationScore={preview.score}
                  muted={muted}
                  onToggleMute={toggleMute}
                  variant="inline"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {PREVIEW_MOODS.map((item, idx) => (
                  <button
                    key={item.mood}
                    type="button"
                    onClick={() => handlePreviewMood(idx)}
                    aria-pressed={selectedIndex === idx}
                    className={`min-h-11 touch-manipulation whitespace-nowrap rounded-[8px] border px-3 py-2 text-xs font-medium transition duration-150 ease-out active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      selectedIndex === idx
                        ? "border-primary bg-primary text-on-primary"
                        : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-muted"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section
          aria-label="How StudyBuddy works"
          className="mt-16 grid gap-8 border-t border-border pt-10 sm:mt-24 sm:grid-cols-3"
        >
          <div className="space-y-2">
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              01
            </span>
            <h2 className="text-balance text-base leading-snug font-semibold tracking-[-0.01em] text-foreground">
              Notes in, 10 questions out
            </h2>
            <p className="max-w-[65ch] text-pretty text-sm leading-relaxed text-muted-foreground">
              Drop in lecture notes, a topic, or a PDF up to 4 MB. Server-side
              AI generates 10 multiple-choice questions and saves your deck.
            </p>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              02
            </span>
            <h2 className="text-balance text-base leading-snug font-semibold tracking-[-0.01em] text-foreground">
              Escalating buddy reactions
            </h2>
            <p className="max-w-[65ch] text-pretty text-sm leading-relaxed text-muted-foreground">
              Wrong answers push frustration from Chill toward Meltdown while
              right answers cool your buddy back down and build your score.
            </p>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              03
            </span>
            <h2 className="text-balance text-base leading-snug font-semibold tracking-[-0.01em] text-foreground">
              Spoken explanations in two languages
            </h2>
            <p className="max-w-[65ch] text-pretty text-sm leading-relaxed text-muted-foreground">
              Choose Pip, Nanay, or Tatay in English or Tagalog. Every answer
              includes a spoken reaction, concept explanation, and one-tap mute.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
