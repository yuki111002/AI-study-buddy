export type MoodState =
  | "chill"
  | "annoyed"
  | "stressed"
  | "frustrated"
  | "meltdown";

export type BuddyVisualMood = MoodState | "happy";

export const BUDDY_CHARACTERS = ["pip", "nanay", "tatay"] as const;
export type BuddyCharacter = (typeof BUDDY_CHARACTERS)[number];

export const BUDDY_MODES = ["patient", "extreme"] as const;
export type BuddyMode = (typeof BUDDY_MODES)[number];

export const BUDDY_LANGUAGES = ["en", "tl"] as const;
export type BuddyLanguage = (typeof BUDDY_LANGUAGES)[number];

export const BUDDY_NAMES: Record<BuddyCharacter, string> = {
  pip: "Pip",
  nanay: "Nanay",
  tatay: "Tatay",
};

export function normalizeBuddyCharacter(value: unknown): BuddyCharacter {
  return BUDDY_CHARACTERS.includes(value as BuddyCharacter)
    ? (value as BuddyCharacter)
    : "pip";
}

export function normalizeBuddyMode(value: unknown): BuddyMode {
  return BUDDY_MODES.includes(value as BuddyMode)
    ? (value as BuddyMode)
    : "patient";
}

export function normalizeBuddyLanguage(value: unknown): BuddyLanguage {
  return BUDDY_LANGUAGES.includes(value as BuddyLanguage)
    ? (value as BuddyLanguage)
    : "en";
}

export const QUIZ_QUESTION_COUNT = 10;

export function calculateNextFrustration(
  current: number,
  isCorrect: boolean,
  buddyMode: BuddyMode = "patient"
): number {
  const delta = isCorrect ? -10 : buddyMode === "extreme" ? 25 : 10;
  return Math.max(0, Math.min(100, current + delta));
}

export function mapMoodState(frustrationScore: number): MoodState {
  if (frustrationScore >= 80) return "meltdown";
  if (frustrationScore >= 60) return "frustrated";
  if (frustrationScore >= 40) return "stressed";
  if (frustrationScore >= 20) return "annoyed";
  return "chill";
}

const CHARACTER_PITCH_RANGE: Record<
  BuddyCharacter,
  { min: number; max: number; happy: number }
> = {
  nanay: { min: 0.86, max: 0.92, happy: 0.9 },
  tatay: { min: 0.82, max: 0.9, happy: 0.86 },
  pip: { min: 0.98, max: 1.05, happy: 1.04 },
};

const SCORE_FRACTION_RE = /(?<!\/)\b(\d{1,2})\s*\/\s*(10|\d{1,2})\b(?!\s*\/\s*\d)/g;

export function formatSpeechText(
  text: string,
  language: BuddyLanguage = "en"
): string {
  const replacement = language === "tl" ? "$1 sa $2" : "$1 out of $2";
  return text.replace(SCORE_FRACTION_RE, replacement);
}

export function getEdgeVoiceProsody(
  character: BuddyCharacter,
  mood?: BuddyVisualMood | "hyped"
): { rate: string; pitch: string } {
  if (character === "nanay") {
    return { rate: "+0%", pitch: "-8%" };
  }
  if (character === "tatay") {
    return { rate: "+0%", pitch: "-4%" };
  }
  switch (mood) {
    case "happy":
    case "hyped":
      return { rate: "+26%", pitch: "+12%" };
    case "annoyed":
    case "stressed":
      return { rate: "+22%", pitch: "+2%" };
    case "frustrated":
    case "meltdown":
      return { rate: "+28%", pitch: "+10%" };
    case "chill":
    default:
      return { rate: "+18%", pitch: "+6%" };
  }
}

export function getVoiceProfile(
  frustrationScore: number,
  mood: BuddyVisualMood,
  buddyCharacter: BuddyCharacter = "pip"
): { pitch: number; rate: number } {
  const pitchRange = CHARACTER_PITCH_RANGE[buddyCharacter] ?? CHARACTER_PITCH_RANGE.pip;
  if (mood === "happy") {
    return {
      pitch: pitchRange.happy,
      rate: 1.18,
    };
  }
  const normalized = Math.max(0, Math.min(100, frustrationScore)) / 100;
  const pitch = pitchRange.min + normalized * (pitchRange.max - pitchRange.min);
  const rate = 1.1 + normalized * 0.12;
  return {
    pitch: Number(pitch.toFixed(2)),
    rate: Number(Math.max(1.1, Math.min(1.22, rate)).toFixed(2)),
  };
}

export function getClosingReaction(
  score: number,
  total: number,
  peakFrustration: number,
  buddyCharacter: BuddyCharacter = "pip",
  buddyMode: BuddyMode = "patient",
  buddyLanguage: BuddyLanguage = "en"
): { mood: BuddyVisualMood; line: string } {
  const ratio = total > 0 ? score / total : 0;

  if (buddyLanguage === "tl") {
    if (buddyCharacter === "nanay" || buddyCharacter === "tatay") {
      const parentLabel = buddyCharacter === "nanay" ? "Nanay" : "Tatay";
      const calmProp =
        buddyCharacter === "nanay"
          ? "Nakatabi muna ang walis tambo ngayon"
          : "Nakatago muna ang sinturon ngayon";
      const wildProp =
        buddyCharacter === "nanay"
          ? "Muntik na talagang lumipad ang walis tambo ko"
          : "Muntik ko nang ilabas ang sinturon ko";

      if (ratio >= 0.8 && peakFrustration < 60) {
        return {
          mood: "happy",
          line:
            buddyMode === "extreme"
              ? `Aba, ${score}/${total}, anak! ${calmProp} dahil ang husay mo pala kapag seryoso kang nag-aaral!`
              : `Ang galing mo, anak! ${score}/${total} — labis na ipinagmamalaki ka ni ${parentLabel} sa iyong tiyaga.`,
        };
      }
      if (ratio >= 0.6) {
        return {
          mood: peakFrustration >= 60 ? "stressed" : "chill",
          line:
            buddyMode === "extreme"
              ? `${score}/${total}, anak — pasado naman, ngunit pinataas mo ang altapresyon ni ${parentLabel}! Magbasa ka pa nang mabuti.`
              : `${score}/${total}, anak — magandang simula iyan! Balikan natin nang mahinahon ang mga tanong na nakaligtaan mo.`,
        };
      }
      if (peakFrustration >= 80 || ratio < 0.4) {
        return {
          mood: "meltdown",
          line:
            buddyMode === "extreme"
              ? `Anak, ${score}/${total}?! ${wildProp}! Basahin mong mabuti ang iyong mga aralin bago ang pagsusulit!`
              : `${score}/${total}, anak — huwag kang panghinaan ng loob. Isa-isahin natin ang mga paliwanag sa ibaba.`,
        };
      }
      return {
        mood: "frustrated",
        line:
          buddyMode === "extreme"
            ? `Anak, ${score}/${total} lamang?! Magtuon ka ng pansin at basahin muli ang iyong mga tala sa ibaba!`
            : `${score}/${total}, anak — malapit ka na! Tingnan natin ang mga paliwanag sa ibaba upang mas luminaw ang bawat paksa.`,
      };
    }

    if (ratio >= 0.8 && peakFrustration < 60) {
      return {
        mood: "happy",
        line: `Aba, ${score}/${total}?! Napakahusay ng iyong sagot at halos hindi ako kinabahan!`,
      };
    }
    if (ratio >= 0.6) {
      return {
        mood: peakFrustration >= 60 ? "stressed" : "chill",
        line: `${score}/${total} — magandang marka iyan! May ilang nakakakabang sandali, ngunit nakapasa ka.`,
      };
    }
    if (peakFrustration >= 80 || ratio < 0.4) {
      return {
        mood: "meltdown",
        line: `${score}/${total} at umabot sa ${peakFrustration}% ang pagkabahala ko! Magpahinga ka sandali at basahin muli ang iyong mga aralin!`,
      };
    }
    return {
      mood: "frustrated",
      line: `${score}/${total}. Hindi naman masama, ngunit balikan natin ang mga maling sagot sa ibaba bago ang pagsusulit.`,
    };
  }

  // Pure English ("en")
  if (buddyCharacter === "nanay" || buddyCharacter === "tatay") {
    const parentLabel = buddyCharacter === "nanay" ? "Nanay" : "Tatay";
    const calmProp =
      buddyCharacter === "nanay"
        ? "The broom stays in the corner today"
        : "The leather belt stays in the closet today";
    const wildProp =
      buddyCharacter === "nanay"
        ? "I almost reached for the broom"
        : "I almost pulled out the leather belt";

    if (ratio >= 0.8 && peakFrustration < 60) {
      return {
        mood: "happy",
        line:
          buddyMode === "extreme"
            ? `Look at that, ${score}/${total}! ${calmProp} — see what happens when you actually study?`
            : `Wonderful job, sweetheart! ${score}/${total} — ${parentLabel} is so proud of your hard work.`,
      };
    }
    if (ratio >= 0.6) {
      return {
        mood: peakFrustration >= 60 ? "stressed" : "chill",
        line:
          buddyMode === "extreme"
            ? `${score}/${total} — you passed, though you definitely raised ${parentLabel}'s blood pressure! Review the misses below.`
            : `${score}/${total} — a solid effort! Let's calmly review the questions you missed together.`,
      };
    }
    if (peakFrustration >= 80 || ratio < 0.4) {
      return {
        mood: "meltdown",
        line:
          buddyMode === "extreme"
            ? `${score}/${total}?! ${wildProp}! Go back and read your study notes carefully before the real test!`
            : `${score}/${total} — do not get discouraged. Let's walk through every explanation below step by step.`,
      };
    }
    return {
      mood: "frustrated",
      line:
        buddyMode === "extreme"
          ? `Only ${score}/${total}?! Sit down, focus, and read every single explanation below!`
          : `${score}/${total} — you are getting closer! Review the explanations below and you will nail the next round.`,
    };
  }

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
  buddyCharacter?: BuddyCharacter;
  buddyMode?: BuddyMode;
  buddyLanguage?: BuddyLanguage;
}

type WrongTemplate = (selected: string, correct: string, reason: string) => string;

function ensureSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

const WRONG_TEMPLATES_EN: Record<MoodState, WrongTemplate[]> = {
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

const RIGHT_TEMPLATES_EN: Record<MoodState, string[]> = {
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

const PARENT_PATIENT_WRONG_EN: WrongTemplate[] = [
  (s, c, r) =>
    `That's alright, sweetheart — "${s}" isn't the right match here, it's "${c}". ${r}`,
  (s, c, r) =>
    `You're getting close! Skip "${s}" this time and go with "${c}". ${r}`,
  (s, c, r) =>
    `Take a slow breath — "${s}" misses the mark, so the correct answer is "${c}". ${r}`,
];

const PARENT_PATIENT_RIGHT_EN = [
  "Well done, sweetheart! That was a thoughtful answer.",
  "Great job! You clearly took time to study your material.",
  "Spot on! Keep up this steady progress.",
];

const NANAY_EXTREME_WRONG_EN: WrongTemplate[] = [
  (s, c, r) =>
    `Did you even study?! Why on earth did you pick "${s}"?! I am about to grab my broom — the right answer is "${c}"! ${r}`,
  (s, c, r) =>
    `Oh my goodness, "${s}"?! Do not make me wave this broom — "${c}" is the answer you need! ${r}`,
  (s, c, r) =>
    `It was right there in your notes! "${s}" is wrong and "${c}" is right — pay attention before the broom comes out! ${r}`,
];

const TATAY_EXTREME_WRONG_EN: WrongTemplate[] = [
  (s, c, r) =>
    `Did you even study?! Seriously, "${s}"?! My hand is already on my leather belt — the right answer is "${c}"! ${r}`,
  (s, c, r) =>
    `Unbelievable, "${s}" is completely wrong! Don't make me reach for the leather belt — you want "${c}"! ${r}`,
  (s, c, r) =>
    `Eyes on the page! Skip "${s}" and memorize "${c}" before that leather belt makes an appearance! ${r}`,
];

const PARENT_EXTREME_RIGHT_EN = [
  "Aha, there it is! You really do know your stuff when you actually focus!",
  "Finally, a correct answer! My blood pressure can come back down now!",
  "Very good! Keep this exact energy going until the final question!",
];

// Pure Tagalog ("tl") templates — zero English mixing
const PIP_WRONG_TL: Record<MoodState, WrongTemplate[]> = {
  chill: [
    (s, c, r) => `Malapit na, ngunit hindi "${s}" ang sagot — "${c}" ang tama. ${r}`,
    (s, c, r) => `Hindi "${s}" sa pagkakataong ito! Ang tamang sagot ay "${c}". ${r}`,
  ],
  annoyed: [
    (s, c, r) => `Sandali, "${s}"?! Hindi iyan — "${c}" ang tamang sagot. ${r}`,
    (s, c, r) => `Huwag "${s}"! Ang tamang sagot dito ay "${c}". ${r}`,
  ],
  stressed: [
    (s, c, r) => `Naku, kinakabahan na ako — mali ang "${s}", dahil "${c}" ang tamang sagot. ${r}`,
    (s, c, r) => `Hinga nang malalim — hindi "${s}" iyan, kundi "${c}". ${r}`,
  ],
  frustrated: [
    (s, c, r) => `Seryoso ka ba sa "${s}"?! Mali iyan — "${c}" ang tamang sagot! ${r}`,
    (s, c, r) => `Bakit "${s}" ang pinili mo gayong malinaw na "${c}" ang sagot?! ${r}`,
  ],
  meltdown: [
    (s, c, r) => `Sumasakit na ang ulo ko — talagang mali ang "${s}"! "${c}" ang tamang sagot! ${r}`,
    (s, c, r) => `Huwag na ulit "${s}", pakiusap! Tandaan mong mabuti na "${c}" ang tamang sagot. ${r}`,
  ],
};

const PIP_RIGHT_TL: Record<MoodState, string[]> = {
  chill: [
    "Tumpak! Napakalinis ng iyong sagot.",
    "Magaling! Sulit ang iyong pagbabasa ng aralin.",
  ],
  annoyed: [
    "Sa wakas! Sabi ko na nga ba kaya mo iyan.",
    "Ayun! Ganiyan ang tamang pagtitiwala sa pinag-aralan.",
  ],
  stressed: [
    "Salamat naman! Kumakalma na muli ang tibok ng puso ko.",
    "Mahusay! Panatilihin mo ang ganiyang konsentrasyon.",
  ],
  frustrated: [
    "Oo! Iyan ang tamang sagot na hinihintay ko — ituloy mo!",
    "Tama! Nakakabawi na tayo, huwag kang titigil!",
  ],
  meltdown: [
    "Salamat sa langit at nakatama ka rin! Huwag mong bitawan ang momentum na ito!",
    "Isang himala! Napakahusay — tuloy-tuloy na hanggang matapos!",
  ],
};

const PARENT_PATIENT_WRONG_TL: WrongTemplate[] = [
  (s, c, r) =>
    `Ayos lang iyan, anak — hindi "${s}" ang sagot dito, kundi "${c}". ${r}`,
  (s, c, r) =>
    `Malapit ka na, anak! Hindi akma ang "${s}" kaya "${c}" ang tamang sagot. ${r}`,
  (s, c, r) =>
    `Hinga muna, anak — laktawan natin ang "${s}", dahil "${c}" ang tama. ${r}`,
];

const PARENT_PATIENT_RIGHT_TL = [
  "Tama ka diyan, anak! Ang galing mo, ituloy mo lamang.",
  "Napakahusay, anak! Kitang-kita na nagbasa ka nang mabuti ng iyong aralin.",
  "Ayos, anak! Tamang-tama ang iyong sagot.",
];

const NANAY_EXTREME_WRONG_TL: WrongTemplate[] = [
  (s, c, r) =>
    `Anak, hindi ka ba nag-aral?! Bakit "${s}" ang pinili mo?! Kukunin ko na ang walis tambo ko — "${c}" ang tamang sagot! ${r}`,
  (s, c, r) =>
    `Jusko, anak! "${s}" daw?! Huwag mong hintaying lumipad ang walis tambo — "${c}" ang dapat mong piliin! ${r}`,
  (s, c, r) =>
    `Anak naman, nasa aralin mo na iyan eh! Mali ang "${s}", "${c}" ang tama — magbasa ka nang mabuti bago ko kunin ang walis tambo! ${r}`,
];

const TATAY_EXTREME_WRONG_TL: WrongTemplate[] = [
  (s, c, r) =>
    `Anak, hindi ka ba nag-aral?! "${s}" pa talaga ang pinili mo?! Hawak ko na ang sinturon ko — "${c}" ang tamang sagot! ${r}`,
  (s, c, r) =>
    `Susmaryosep, anak! Mali ang "${s}"! Huwag mong painitin ang sinturon ni Tatay — "${c}" ang dapat! ${r}`,
  (s, c, r) =>
    `Anak, magtuon ka ng pansin! Hindi "${s}" iyan kundi "${c}" — tandaan mo ito upang hindi na lumabas ang sinturon! ${r}`,
];

const PARENT_EXTREME_RIGHT_TL = [
  "Aba, tumpak, anak! Kaya mo naman pala kapag seryoso ka!",
  "Ayun! Tama, anak — nakahinga rin nang maluwag ang puso ko!",
  "Napakahusay, anak! Ituloy mo iyan hanggang sa huling tanong!",
];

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
  const character = input.buddyCharacter ?? "pip";
  const mode = input.buddyMode ?? "patient";
  const language = input.buddyLanguage ?? "en";

  if (input.isCorrect) {
    const options =
      language === "tl"
        ? character === "pip"
          ? PIP_RIGHT_TL[input.moodState]
          : mode === "extreme"
            ? PARENT_EXTREME_RIGHT_TL
            : PARENT_PATIENT_RIGHT_TL
        : character === "pip"
          ? RIGHT_TEMPLATES_EN[input.moodState]
          : mode === "extreme"
            ? PARENT_EXTREME_RIGHT_EN
            : PARENT_PATIENT_RIGHT_EN;

    const lead = options[pickIndex(options.length, input.variantSeed)];
    const cleanOption = input.correctOption.trim();
    const mentionsAnswer =
      !cleanOption || cleanExplanation.includes(cleanOption);
    const answerConfirm =
      language === "tl"
        ? `Ang tamang sagot ay "${cleanOption}".`
        : `"${cleanOption}" is right.`;
    const detail = mentionsAnswer
      ? cleanExplanation
      : `${answerConfirm} ${cleanExplanation}`.trim();
    return {
      buddyLine: detail ? `${lead} ${detail}` : lead,
      explanation: input.baseExplanation,
    };
  }

  let templates: WrongTemplate[];
  if (language === "tl") {
    if (character === "nanay") {
      templates =
        mode === "extreme" ? NANAY_EXTREME_WRONG_TL : PARENT_PATIENT_WRONG_TL;
    } else if (character === "tatay") {
      templates =
        mode === "extreme" ? TATAY_EXTREME_WRONG_TL : PARENT_PATIENT_WRONG_TL;
    } else {
      templates = PIP_WRONG_TL[input.moodState];
    }
  } else {
    if (character === "nanay") {
      templates =
        mode === "extreme" ? NANAY_EXTREME_WRONG_EN : PARENT_PATIENT_WRONG_EN;
    } else if (character === "tatay") {
      templates =
        mode === "extreme" ? TATAY_EXTREME_WRONG_EN : PARENT_PATIENT_WRONG_EN;
    } else {
      templates = WRONG_TEMPLATES_EN[input.moodState];
    }
  }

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
