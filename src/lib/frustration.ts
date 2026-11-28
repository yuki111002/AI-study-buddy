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
    return { pitch: 1.14, rate: 0.98 };
  }
  const normalized = Math.max(0, Math.min(100, frustrationScore)) / 100;
  return {
    pitch: Number((1.0 + normalized * 0.28).toFixed(2)),
    rate: Number((0.9 + normalized * 0.12).toFixed(2)),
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

export interface FallbackReactionInput {
  isCorrect: boolean;
  moodState: MoodState;
  selectedOption: string;
  correctOption: string;
  baseExplanation: string;
  variantSeed?: number | string;
}

type WrongTemplate = (selected: string, correct: string, reason: string) => string;

function ensureSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

const WRONG_TEMPLATES: Record<MoodState, WrongTemplate[]> = {
  chill: [
    (s, c, r) => `Close one, but "${s}" isn't it — the right answer is "${c}". ${r}`,
    (s, c, r) => `Not "${s}" this time! You want "${c}" instead. ${r}`,
    (s, c, r) => `Almost had it, though "${s}" misses the mark — it's "${c}". ${r}`,
    (s, c, r) => `Good guess with "${s}", but the notes point to "${c}". ${r}`,
  ],
  annoyed: [
    (s, c, r) => `Wait, "${s}"?! No, it's "${c}". ${r}`,
    (s, c, r) => `Come on, not "${s}" — the correct answer is "${c}". ${r}`,
    (s, c, r) => `Hold up, "${s}" doesn't fit here at all; it's "${c}". ${r}`,
    (s, c, r) => `Didn't we just review this? Skip "${s}" and lock in "${c}". ${r}`,
  ],
  stressed: [
    (s, c, r) => `Oof, my palms are sweating — "${s}" is wrong here, the answer is "${c}". ${r}`,
    (s, c, r) => `Nooo, not "${s}"! Remember, it's "${c}". ${r}`,
    (s, c, r) => `You're making me nervous picking "${s}" — the right one is "${c}". ${r}`,
    (s, c, r) => `Deep breaths... "${s}" isn't right; you need "${c}". ${r}`,
  ],
  frustrated: [
    (s, c, r) => `Seriously, "${s}"?! That's not right — the actual answer is "${c}". ${r}`,
    (s, c, r) => `You're spiking my blood pressure with "${s}"! It has to be "${c}". ${r}`,
    (s, c, r) => `Why "${s}" when the notes clearly point to "${c}"?! ${r}`,
    (s, c, r) => `Stop guessing "${s}" — lock in "${c}" for the exam! ${r}`,
  ],
  meltdown: [
    (s, c, r) => `I am losing my mind — "${s}" is completely off! The correct answer is "${c}". ${r}`,
    (s, c, r) => `My study-spirit soul just left my body over "${s}"! It's "${c}", please remember this! ${r}`,
    (s, c, r) => `Not "${s}" again, I'm begging you! The right answer is "${c}". ${r}`,
    (s, c, r) => `We are in full panic mode because "${s}" is wrong! Burn "${c}" into your brain right now. ${r}`,
  ],
};

const RIGHT_TEMPLATES: Record<MoodState, string[]> = {
  chill: [
    "Clean hit! Easy money, keep rolling.",
    "Nailed it — smooth work on that one.",
    "Spot on! Your notes are paying off.",
  ],
  annoyed: [
    "FINALLY! Okay, I forgive you a little bit.",
    "There we go — knew you had that one in you!",
    "See? That's what happens when you trust your notes.",
  ],
  stressed: [
    "Phew! Thank goodness — my heart rate is coming back down.",
    "Oh relief, you nailed it! Keep that focus locked in.",
    "Yes! Saved us both from a mini heart attack there.",
  ],
  frustrated: [
    "YES! That's what I'm talking about — keep the comeback alive!",
    "Boom! Now we're back on track, don't let up!",
    "Thank you! That's the exact answer I needed to see.",
  ],
  meltdown: [
    "OH THANK GOODNESS YOU GOT ONE RIGHT! Don't stop now!",
    "We are SO back! Keep this exact energy going!",
    "A miracle! You nailed it — ride this momentum to the finish!",
  ],
};

let fallbackRotationCounter = 0;

function pickIndex(length: number, seed?: number | string): number {
  if (typeof seed === "number" && Number.isFinite(seed)) {
    return Math.abs(Math.trunc(seed)) % length;
  }
  if (typeof seed === "string" && seed.length > 0) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 31 + seed.charCodeAt(i)) | 0;
    }
    return Math.abs(hash) % length;
  }
  const idx = fallbackRotationCounter % length;
  fallbackRotationCounter = (fallbackRotationCounter + 1) % 10000;
  return idx;
}

export function getFallbackBuddyReaction(input: FallbackReactionInput): {
  buddyLine: string;
  explanation: string;
} {
  const cleanExplanation = ensureSentence(input.baseExplanation);

  if (input.isCorrect) {
    const options = RIGHT_TEMPLATES[input.moodState];
    const lead = options[pickIndex(options.length, input.variantSeed)];
    const cleanOption = input.correctOption.trim();
    const mentionsAnswer =
      !cleanOption || cleanExplanation.includes(cleanOption);
    const detail = mentionsAnswer
      ? cleanExplanation
      : `"${cleanOption}" is right. ${cleanExplanation}`.trim();
    return {
      buddyLine: detail ? `${lead} ${detail}` : lead,
      explanation: input.baseExplanation,
    };
  }

  const templates = WRONG_TEMPLATES[input.moodState];
  const template = templates[pickIndex(templates.length, input.variantSeed)];
  return {
    buddyLine: template(
      input.selectedOption,
      input.correctOption,
      cleanExplanation
    ),
    explanation: input.baseExplanation,
  };
}
