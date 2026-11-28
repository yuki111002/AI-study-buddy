"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BookOpen, Flame, Sparkles, Volume2 } from "lucide-react";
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

export default function LandingPage() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { speak, isSpeaking, muted, toggleMute } = useBuddyVoice();
  const preview = PREVIEW_MOODS[selectedIndex];

  function handlePreviewMood(idx: number) {
    setSelectedIndex(idx);
    const next = PREVIEW_MOODS[idx];
    void speak(next.line, next.score, next.mood);
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-3 px-5 py-4 sm:gap-5 sm:px-8 lg:px-12">
          <div className="inline-flex min-w-0 shrink-0 items-center gap-2.5 text-base font-bold tracking-tight text-foreground sm:text-lg">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="whitespace-nowrap sm:hidden">StudyBuddy</span>
            <span className="hidden whitespace-nowrap sm:inline">
              AI Study &amp; Quiz Buddy
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3.5">
            <Link
              href="/auth"
              className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-4"
            >
              Sign in
            </Link>
            <Link
              href="/auth?mode=register"
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold text-on-primary shadow-sm transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-4"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-5 py-10 sm:px-8 sm:py-16 lg:px-12">
        <section className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="max-w-2xl space-y-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1.5 text-xs font-bold text-primary">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              10-Question Interactive Study Pilot
            </span>
            <h1 className="text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-5xl">
              Quiz your notes before your{" "}
              <span className="text-primary">study buddy</span> loses it.
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
              Paste study notes or upload a <code>.txt</code>/<code>.pdf</code>{" "}
              file. Our server-side AI turns them into a sharp 10-question quiz
              while Pip sits in the corner tracking your misses and reacting out
              loud.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/auth?mode=register"
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-bold text-on-primary shadow-md transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-base"
              >
                <span>Start Your First 10-Question Quiz</span>
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                href="/auth"
                className="inline-flex min-h-12 items-center whitespace-nowrap rounded-2xl border border-border bg-card px-5 py-3 text-sm font-bold text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-base"
              >
                I already have an account
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-5 rounded-3xl border-2 border-border bg-card p-5 shadow-xl sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-muted-foreground">
                Meet Pip · Live Mood Preview
              </p>
              <span className="text-xs font-semibold text-primary">
                Click a mood to hear Pip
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

            <div className="grid grid-cols-3 gap-2.5">
              {PREVIEW_MOODS.map((item, idx) => (
                <button
                  key={item.mood}
                  type="button"
                  onClick={() => handlePreviewMood(idx)}
                  aria-pressed={selectedIndex === idx}
                  className={`min-h-11 touch-manipulation whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    selectedIndex === idx
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border bg-muted text-foreground hover:border-primary/40"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-14 grid gap-6 sm:mt-20 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-7">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              10 Questions, Zero Fluff
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Drop in lecture notes, a topic, or a PDF. Server-side AI generates
              exactly 10 targeted multiple-choice questions and saves your deck.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-7">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <Flame className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Live Frustration Tracking
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Wrong answers push frustration up (+20) from Chill to Meltdown.
              Right answers calm Pip back down (-10) and boost your score.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-7">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Spoken AI Reactions
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Pip speaks every reaction out loud with pitch and speed tied to
              frustration — plus instant concept explanations and a mute button.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
