"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import { ArrowRight, FileText, Flame, Volume2 } from "lucide-react";
import { CornerBuddy } from "@/components/CornerBuddy";
import { unlockBuddyAudio, useBuddyVoice } from "@/hooks/useBuddyVoice";
import {
  BUDDY_CHARACTERS,
  BUDDY_NAMES,
  type BuddyCharacter,
  type BuddyVisualMood,
} from "@/lib/frustration";
import { getStoredTheme, subscribeSystemTheme } from "@/lib/theme";

const PREVIEW_MOODS: Array<{
  mood: BuddyVisualMood;
  score: number;
  label: string;
  line: string;
  glowClass: string;
  activeClass: string;
  idleTintClass: string;
}> = [
  {
    mood: "chill",
    score: 0,
    label: "Chill",
    line: "Paste your notes and let's knock out 10 quick questions. Easy!",
    glowClass: "bg-violet-500/20",
    activeClass: "border-violet-600 bg-violet-600 text-white",
    idleTintClass: "border-border bg-background text-foreground hover:border-violet-400/60 hover:bg-violet-500/10",
  },
  {
    mood: "annoyed",
    score: 25,
    label: "Annoyed",
    line: "Wait... we literally just read that line two minutes ago!",
    glowClass: "bg-amber-500/22",
    activeClass: "border-amber-600 bg-amber-600 text-white",
    idleTintClass: "border-border bg-background text-foreground hover:border-amber-400/60 hover:bg-amber-500/10",
  },
  {
    mood: "stressed",
    score: 45,
    label: "Stressed",
    line: "Okay, deep breaths — please get the next one right!",
    glowClass: "bg-orange-500/22",
    activeClass: "border-orange-600 bg-orange-600 text-white",
    idleTintClass: "border-border bg-background text-foreground hover:border-orange-400/60 hover:bg-orange-500/10",
  },
  {
    mood: "frustrated",
    score: 65,
    label: "Frustrated",
    line: "Seriously?! You're trying to give your study buddy gray hair!",
    glowClass: "bg-rose-500/24",
    activeClass: "border-rose-600 bg-rose-600 text-white",
    idleTintClass: "border-border bg-background text-foreground hover:border-rose-400/60 hover:bg-rose-500/10",
  },
  {
    mood: "meltdown",
    score: 90,
    label: "Meltdown",
    line: "MAYDAY! Open the textbook before I evaporate!",
    glowClass: "bg-red-500/26",
    activeClass: "border-red-600 bg-red-600 text-white",
    idleTintClass: "border-border bg-background text-foreground hover:border-red-400/60 hover:bg-red-500/10",
  },
  {
    mood: "happy",
    score: 10,
    label: "Hyped",
    line: "Boom! Nailed it — keep that streak going!",
    glowClass: "bg-emerald-500/20",
    activeClass: "border-emerald-600 bg-emerald-600 text-white",
    idleTintClass: "border-border bg-background text-foreground hover:border-emerald-400/60 hover:bg-emerald-500/10",
  },
];

const QUIZ_SLOTS = Array.from({ length: 10 }, (_, idx) => idx);

export default function LandingPage() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedBuddy, setSelectedBuddy] = useState<BuddyCharacter>("pip");
  const [cardTilt, setCardTilt] = useState<{
    rotateX: number;
    rotateY: number;
    spotX: number;
    spotY: number;
    active: boolean;
  }>({ rotateX: 0, rotateY: 0, spotX: 50, spotY: 50, active: false });
  const { speak, isSpeaking, muted, toggleMute } = useBuddyVoice();
  const preview = PREVIEW_MOODS[selectedIndex];
  const buddyName = BUDDY_NAMES[selectedBuddy];

  useEffect(() => {
    document.documentElement.dataset.theme = getStoredTheme();
    return subscribeSystemTheme();
  }, []);

  function handlePreviewMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function" ||
      !window.matchMedia("(hover: hover)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const xRatio = (e.clientX - rect.left) / rect.width;
    const yRatio = (e.clientY - rect.top) / rect.height;
    setCardTilt({
      rotateX: Number(((0.5 - yRatio) * 8).toFixed(2)),
      rotateY: Number(((xRatio - 0.5) * 8).toFixed(2)),
      spotX: Math.round(xRatio * 100),
      spotY: Math.round(yRatio * 100),
      active: true,
    });
  }

  function handlePreviewMouseLeave() {
    setCardTilt((prev) =>
      prev.active
        ? { rotateX: 0, rotateY: 0, spotX: 50, spotY: 50, active: false }
        : prev
    );
  }

  function handlePreviewMood(idx: number) {
    unlockBuddyAudio();
    setSelectedIndex(idx);
    const next = PREVIEW_MOODS[idx];
    void speak(next.line, next.score, next.mood, selectedBuddy, "en", {
      preview: true,
    });
  }

  function handleSelectBuddy(character: BuddyCharacter) {
    setSelectedBuddy(character);
  }

  const litSlots = Math.max(1, Math.min(10, Math.round(preview.score / 10) || 1));

  return (
    <div className="study-sheet-surface min-h-dvh overflow-x-clip text-foreground">
      <header className="app-nav-header sticky top-3 z-30 mx-auto mt-3 flex w-[calc(100%-1.5rem)] max-w-[1600px] items-center justify-between gap-3 rounded-2xl border border-border bg-card/95 px-3.5 py-2.5 shadow-sm backdrop-blur-md sm:top-4 sm:mt-4 sm:w-[calc(100%-3rem)] sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-11 shrink-0 items-center gap-2 text-[0.9375rem] leading-none font-semibold tracking-normal text-foreground transition-colors duration-150 ease-out hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <img
            src="/StudyBuddy-logo.jpg"
            alt=""
            aria-hidden="true"
            width={28}
            height={28}
            className="w-7 h-7 shrink-0 rounded-lg object-cover"
          />
          <span>StudyBuddy</span>
        </Link>

        <Link
          href="/auth"
          className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-xl border border-primary/45 bg-primary/12 px-4 py-2 text-sm font-semibold text-primary shadow-xs transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-primary hover:text-on-primary hover:shadow-sm active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Sign in
        </Link>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 pt-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-8 sm:pt-16 lg:px-12">
        <section className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-6 lg:col-span-7">
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              10-question study sheets · English &amp; Tagalog voice
            </p>
            <h1 className="text-balance text-[2.25rem] leading-[1.08] font-medium tracking-[-0.022em] text-foreground sm:text-[3.25rem]">
              Quiz your notes before your study buddy{" "}
              <span className="relative inline-block sm:whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="highlighter-stroke pointer-events-none absolute inset-y-0.5 -inset-x-1.5 -rotate-1 rounded-md bg-amber-300/75 dark:bg-amber-400/35"
                />
                <span className="relative">loses it.</span>
              </span>
            </h1>
            <p className="max-w-[65ch] text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              Paste lecture notes or upload a <code>.txt</code> or{" "}
              <code>.pdf</code> file. StudyBuddy builds a 10-question quiz sheet
              while Pip, Nanay, or Tatay tracks your misses and reacts out loud.
            </p>
            <div className="pt-2">
              <Link
                href="/auth?mode=register"
                className="group inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-on-primary shadow-sm transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-secondary hover:shadow-md active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-base"
              >
                <span>Start a 10-question quiz</span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Single elevated focal card with mood-reactive ambient glow + pointer-tracking tilt/spotlight */}
          <div
            className="relative lg:col-span-5"
            onMouseMove={handlePreviewMouseMove}
            onMouseLeave={handlePreviewMouseLeave}
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-3 rounded-3xl blur-2xl transition-colors duration-300 ${preview.glowClass}`}
            />
            <div
              style={
                {
                  transform: `perspective(1000px) rotateX(${cardTilt.rotateX}deg) rotateY(${cardTilt.rotateY}deg)`,
                  transition: cardTilt.active
                    ? "transform 120ms ease-out"
                    : "transform 300ms var(--ease-out-crisp)",
                } as CSSProperties
              }
              className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-lg will-change-transform"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200"
                style={{
                  opacity: cardTilt.active ? 1 : 0,
                  background: `radial-gradient(320px circle at ${cardTilt.spotX}% ${cardTilt.spotY}%, rgba(255, 255, 255, 0.16), transparent 65%)`,
                }}
              />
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
                {/* 3-tab buddy switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="group"
                    aria-label="Choose study buddy preview"
                    className="inline-flex rounded-xl border border-border bg-muted/70 p-1"
                  >
                    {BUDDY_CHARACTERS.map((char) => {
                      const active = selectedBuddy === char;
                      return (
                        <button
                          key={char}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleSelectBuddy(char)}
                          className={`min-h-9 touch-manipulation rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150 ease-out hover:-translate-y-0.5 hover:shadow-xs active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer ${
                            active
                              ? "bg-card text-foreground shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {BUDDY_NAMES[char]}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    Select a mood to hear {buddyName}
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
                    character={selectedBuddy}
                    buddyMode="extreme"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {PREVIEW_MOODS.map((item, idx) => (
                    <button
                      key={item.mood}
                      type="button"
                      onClick={() => handlePreviewMood(idx)}
                      aria-pressed={selectedIndex === idx}
                      className={`min-h-11 touch-manipulation rounded-xl border px-3 py-2 text-center text-xs font-medium transition-all duration-150 ease-out hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                        selectedIndex === idx ? item.activeClass : item.idleTintClass
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Open 01 / 02 / 03 feature columns directly on the ruled-paper surface (no card boxes) */}
        <section
          aria-label="How StudyBuddy works"
          className="mt-16 grid gap-10 border-t border-border pt-10 sm:mt-24 sm:grid-cols-3"
        >
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                01
              </span>
            </div>
            <h2 className="text-balance text-base leading-snug font-semibold tracking-normal text-foreground">
              Notes in, 10 questions out
            </h2>
            <p className="max-w-[65ch] text-pretty text-sm leading-relaxed text-muted-foreground">
              Drop in lecture notes, a topic, or a PDF up to 4 MB. Server-side
              AI generates 10 multiple-choice questions and saves your deck.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                02
              </span>
            </div>
            <h2 className="text-balance text-base leading-snug font-semibold tracking-normal text-foreground">
              Escalating buddy reactions
            </h2>
            <p className="max-w-[65ch] text-pretty text-sm leading-relaxed text-muted-foreground">
              Wrong answers push frustration from Chill toward Meltdown while
              right answers cool your buddy back down and build your score.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-400">
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                03
              </span>
            </div>
            <h2 className="text-balance text-base leading-snug font-semibold tracking-normal text-foreground">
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
