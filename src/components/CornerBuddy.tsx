"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Volume2, VolumeX } from "lucide-react";
import type { BuddyVisualMood } from "@/lib/frustration";

export interface CornerBuddyProps {
  mood: BuddyVisualMood;
  isSpeaking: boolean;
  dialogue?: string | null;
  frustrationScore?: number;
  muted: boolean;
  onToggleMute: () => void;
  variant?: "fixed" | "inline";
}

const MOOD_META: Record<
  BuddyVisualMood,
  { label: string; badgeClass: string; bodyFill: string; cheekFill: string }
> = {
  chill: {
    label: "Chill",
    badgeClass: "bg-violet-100 text-violet-800 border-violet-200",
    bodyFill: "#C4B5FD",
    cheekFill: "#F9A8D4",
  },
  happy: {
    label: "Hyped",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    bodyFill: "#A7F3D0",
    cheekFill: "#FDA4AF",
  },
  annoyed: {
    label: "Annoyed",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    bodyFill: "#FDE68A",
    cheekFill: "#FDBA74",
  },
  stressed: {
    label: "Stressed",
    badgeClass: "bg-orange-100 text-orange-800 border-orange-200",
    bodyFill: "#FDBA74",
    cheekFill: "#FB7185",
  },
  frustrated: {
    label: "Frustrated",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
    bodyFill: "#FDA4AF",
    cheekFill: "#EF4444",
  },
  meltdown: {
    label: "Meltdown",
    badgeClass: "bg-red-100 text-red-900 border-red-300",
    bodyFill: "#FCA5A5",
    cheekFill: "#DC2626",
  },
};

/**
 * Customize your mascot artwork here!
 * Replace this StudySpiritSvg body with any custom SVG or animation while
 * keeping the `{ mood, isSpeaking }` props contract intact.
 */
function StudySpiritSvg({
  mood,
  isSpeaking,
}: {
  mood: BuddyVisualMood;
  isSpeaking: boolean;
}) {
  const { bodyFill, cheekFill } = MOOD_META[mood];

  return (
    <svg
      data-testid="corner-buddy-svg"
      data-mood={mood}
      viewBox="0 0 120 120"
      className="h-24 w-24 drop-shadow-md select-none"
      role="img"
      aria-label={`Pip the study spirit looking ${MOOD_META[mood].label.toLowerCase()}`}
    >
      {/* Floating spirit aura wisps */}
      <circle cx="22" cy="30" r="5" fill={bodyFill} opacity="0.55" />
      <circle cx="100" cy="26" r="4" fill={bodyFill} opacity="0.6" />

      {/* Mood-specific top effects */}
      {mood === "happy" && (
        <g fill="#059669">
          <path d="M96 16 L99 22 L105 25 L99 28 L96 34 L93 28 L87 25 L93 22 Z" />
          <path d="M24 14 L26 18 L30 20 L26 22 L24 26 L22 22 L18 20 L22 18 Z" />
        </g>
      )}
      {mood === "stressed" && (
        <path
          d="M95 28 C99 36 101 41 95 45 C89 41 91 36 95 28 Z"
          fill="#38BDF8"
          stroke="#0284C7"
          strokeWidth="1.5"
        />
      )}
      {mood === "frustrated" && (
        <g stroke="#DC2626" strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M90 22 Q95 27 90 32" />
          <path d="M98 22 Q93 27 98 32" />
        </g>
      )}
      {mood === "meltdown" && (
        <g fill="#DC2626">
          <path d="M24 28 L30 14 L34 23 L40 16 L36 32 Z" />
          <path d="M96 28 L90 14 L86 23 L80 16 L84 32 Z" />
        </g>
      )}

      {/* Study-spirit rounded ghost-flame body */}
      <path
        d="M60 18 C85 18 98 36 98 62 C98 84 92 100 84 102 C78 103 74 96 69 96 C64 96 63 103 60 103 C57 103 56 96 51 96 C46 96 42 103 36 102 C28 100 22 84 22 62 C22 36 35 18 60 18 Z"
        fill={bodyFill}
        stroke="#0F172A"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Tiny study bookmark/sprout tuft on head */}
      <path
        d="M60 18 C58 10 66 8 69 14"
        fill="none"
        stroke="#0F172A"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Rosy cheeks */}
      <ellipse cx="38" cy="67" rx="6" ry="3.5" fill={cheekFill} opacity="0.7" />
      <ellipse cx="82" cy="67" rx="6" ry="3.5" fill={cheekFill} opacity="0.7" />

      {/* Eyes & eyebrows per mood */}
      {mood === "happy" ? (
        <g stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" fill="none">
          <path d="M39 58 Q45 50 51 58" />
          <path d="M69 58 Q75 50 81 58" />
        </g>
      ) : mood === "meltdown" ? (
        <g stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" fill="none">
          <path d="M40 50 L50 60 M50 50 L40 60" />
          <path d="M70 50 L80 60 M80 50 L70 60" />
          <path d="M37 44 L53 49" />
          <path d="M83 44 L67 49" />
        </g>
      ) : (
        <g>
          <circle cx="45" cy="57" r="5" fill="#0F172A" />
          <circle cx="75" cy="57" r="5" fill="#0F172A" />
          <circle cx="47" cy="55" r="1.7" fill="#FFFFFF" />
          <circle cx="77" cy="55" r="1.7" fill="#FFFFFF" />
          {mood === "annoyed" && (
            <g stroke="#0F172A" strokeWidth="3" strokeLinecap="round">
              <path d="M38 48 L52 50" />
              <path d="M68 50 L82 46" />
            </g>
          )}
          {mood === "stressed" && (
            <g stroke="#0F172A" strokeWidth="3" strokeLinecap="round">
              <path d="M38 51 L51 46" />
              <path d="M82 51 L69 46" />
            </g>
          )}
          {mood === "frustrated" && (
            <g stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round">
              <path d="M37 46 L52 52" />
              <path d="M83 46 L68 52" />
            </g>
          )}
        </g>
      )}

      {/* Mouth (animates open oval when speaking) */}
      {isSpeaking ? (
        <ellipse
          cx="60"
          cy="74"
          rx="8"
          ry="6"
          fill="#0F172A"
          stroke="#0F172A"
          strokeWidth="2"
        />
      ) : mood === "chill" || mood === "happy" ? (
        <path
          d="M52 72 Q60 80 68 72"
          fill="none"
          stroke="#0F172A"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ) : mood === "annoyed" ? (
        <path
          d="M52 75 L68 73"
          fill="none"
          stroke="#0F172A"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ) : mood === "stressed" ? (
        <path
          d="M51 75 Q55 71 60 75 Q65 79 69 75"
          fill="none"
          stroke="#0F172A"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M51 79 Q60 70 69 79"
          fill="none"
          stroke="#0F172A"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function CornerBuddy({
  mood,
  isSpeaking,
  dialogue,
  muted,
  onToggleMute,
  variant = "fixed",
}: CornerBuddyProps) {
  const [minimizedDialogue, setMinimizedDialogue] = useState<string | null>(null);
  const meta = MOOD_META[mood];
  const trimmedDialogue = dialogue?.trim() ?? "";
  const hasDialogue = trimmedDialogue.length > 0;
  const isMinimized = hasDialogue && minimizedDialogue === trimmedDialogue;
  const animationClass = isSpeaking
    ? "animate-buddy-talk"
    : mood === "meltdown" || mood === "frustrated"
      ? "animate-buddy-shake"
      : "animate-buddy-float";

  const wrapperClass =
    variant === "fixed"
      ? "relative flex w-full flex-col items-stretch gap-2 lg:fixed lg:bottom-6 lg:right-6 lg:z-40 lg:w-full lg:max-w-sm lg:items-end"
      : "flex w-full flex-col items-center gap-3 sm:items-end";

  const headerControls = (
    <div className="flex items-center justify-between gap-2">
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.badgeClass}`}
      >
        Pip · {meta.label}
      </span>
      <div className="flex items-center gap-1.5">
        {hasDialogue && (
          <button
            type="button"
            onClick={() =>
              setMinimizedDialogue(isMinimized ? null : trimmedDialogue)
            }
            aria-label={
              isMinimized ? "Show Pip's message" : "Minimize Pip's message"
            }
            aria-expanded={!isMinimized}
            className="inline-flex h-11 w-11 touch-manipulation items-center justify-center rounded-xl border border-border bg-muted text-foreground transition hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
          >
            {isMinimized ? (
              <ChevronUp className="h-4 w-4 text-primary" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            )}
          </button>
        )}
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? "Unmute buddy voice" : "Mute buddy voice"}
          className="inline-flex h-11 w-11 touch-manipulation items-center justify-center rounded-xl border border-border bg-muted text-foreground transition hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <aside aria-label="Study buddy mascot" className={wrapperClass}>
      {/* Speech Bubble (hidden when dialogue is empty or minimized) */}
      {hasDialogue && !isMinimized ? (
        <div
          role="status"
          aria-live="polite"
          className="w-full rounded-2xl border-2 border-border bg-card p-3.5 shadow-lg"
        >
          <div className="mb-1.5">{headerControls}</div>
          <p className="max-h-40 overflow-y-auto text-justify text-sm leading-relaxed font-semibold text-foreground sm:max-h-48">
            {trimmedDialogue}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card/95 px-2.5 py-1.5 shadow-md">
          {headerControls}
        </div>
      )}

      {/* Animated Mascot Avatar */}
      <div
        data-testid="corner-buddy-avatar"
        className={`self-end rounded-full bg-card/90 p-1.5 shadow-md ring-2 ring-border ${animationClass}`}
      >
        <StudySpiritSvg mood={mood} isSpeaking={isSpeaking} />
      </div>
    </aside>
  );
}
