export type MoodState =
  | "chill"
  | "annoyed"
  | "stressed"
  | "frustrated"
  | "meltdown";

export type BuddyVisualMood = MoodState | "happy";

export const QUIZ_QUESTION_COUNT = 10;

export function calculateNextFrustration(
  current: number,
  isCorrect: boolean
): number {
  const delta = isCorrect ? -10 : 20;
  return Math.max(0, Math.min(100, current + delta));
}

export function mapMoodState(frustrationScore: number): MoodState {
  if (frustrationScore >= 80) return "meltdown";
  if (frustrationScore >= 60) return "frustrated";
  if (frustrationScore >= 40) return "stressed";
  if (frustrationScore >= 20) return "annoyed";
  return "chill";
}

export function getVoiceProfile(
  frustrationScore: number,
  mood: BuddyVisualMood
): { pitch: number; rate: number } {
  if (mood === "happy") {
    return { pitch: 1.18, rate: 1.04 };
  }
  const normalized = Math.max(0, Math.min(100, frustrationScore)) / 100;
  return {
    pitch: Number((1.0 + normalized * 0.35).toFixed(2)),
    rate: Number((0.98 + normalized * 0.32).toFixed(2)),
  };
}

export function getClosingReaction(
  score: number,
  total: number,
  peakFrustration: number
): { mood: BuddyVisualMood; line: string } {
  const ratio = total > 0 ? score / total : 0;
  if (ratio >= 0.8 && peakFrustration < 60) {
    return {
      mood: "happy",
      line: `Okay, ${score}/${total}?! You actually cooked on this one. My stress meter barely moved!`,
    };
  }
  if (ratio >= 0.6) {
    return {
      mood: peakFrustration >= 60 ? "stressed" : "chill",
      line: `${score}/${total} — solid pass! You gave me a couple heart attacks along the way, though.`,
    };
  }
  if (peakFrustration >= 80 || ratio < 0.4) {
    return {
      mood: "meltdown",
      line: `${score}/${total} with ${peakFrustration}% peak frustration... I need a nap and you need to reread those notes!`,
    };
  }
  return {
    mood: "frustrated",
    line: `${score}/${total}. Not a disaster, but let's review the misses below before the real exam.`,
  };
}
