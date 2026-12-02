"use client";

import { Flame } from "lucide-react";
import type { MoodState } from "@/lib/frustration";

const MOOD_COLORS: Record<MoodState, { bar: string; text: string; label: string }> = {
  chill: { bar: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400", label: "Chill" },
  annoyed: { bar: "bg-amber-400", text: "text-amber-700 dark:text-amber-300", label: "Annoyed" },
  stressed: { bar: "bg-orange-500", text: "text-orange-700 dark:text-orange-300", label: "Stressed" },
  frustrated: { bar: "bg-rose-500", text: "text-rose-700 dark:text-rose-300", label: "Frustrated" },
  meltdown: { bar: "bg-red-600", text: "text-red-700 dark:text-red-400", label: "Meltdown!" },
};

export function FrustrationMeter({
  score,
  mood,
}: {
  score: number;
  mood: MoodState;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const style = MOOD_COLORS[mood];

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
          <Flame className={`h-4 w-4 ${style.text}`} aria-hidden="true" />
          Buddy Frustration Meter
        </span>
        <span className={`text-sm font-bold ${style.text}`}>
          {clamped}/100 · {style.label}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Buddy frustration score"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className="h-3.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
