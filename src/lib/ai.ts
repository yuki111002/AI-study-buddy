import { z } from "zod";
import {
  QUIZ_QUESTION_COUNT,
  getFallbackBuddyReaction,
  type BuddyCharacter,
  type BuddyLanguage,
  type BuddyMode,
  type MoodState,
} from "./frustration";
import { MAX_STUDY_TEXT_CHARS } from "./note-parser";

const questionSchema = z.object({
  prompt: z.string().trim().min(5),
  options: z.tuple([
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
  ]),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(5),
});

const quizArraySchema = z.array(questionSchema).length(QUIZ_QUESTION_COUNT);

const reactionSchema = z.object({
  buddyLine: z.string().trim().min(3).max(500),
  explanation: z.string().trim().min(5).max(500),
});

export type GeneratedQuestion = z.infer<typeof questionSchema>;
export type BuddyReactionResult = z.infer<typeof reactionSchema>;

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export function parseQuizQuestionsJson(raw: string): GeneratedQuestion[] {
  const cleaned = stripJsonFences(raw);
  const parsed: unknown = JSON.parse(cleaned);
  const candidate =
    Array.isArray(parsed)
      ? parsed
      : typeof parsed === "object" &&
          parsed !== null &&
          "questions" in parsed &&
          Array.isArray((parsed as { questions: unknown }).questions)
        ? (parsed as { questions: unknown[] }).questions
        : parsed;

  return quizArraySchema.parse(candidate);
}

const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
] as const;

const RATE_LIMIT_ERROR_MESSAGE =
  "AI rate limit reached for now. Please try again in a moment.";

// shortcut: 2400ms timeout falls back to varied mood-aware explanations if the LLM lags; raise if streaming is added
const REACTION_TIMEOUT_MS = 2400;
const GENERATION_TIMEOUT_MS = 50_000;

interface CallAiOptions {
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

async function extractUpstreamError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    const message = data?.error?.message
      ?.replace(/https?:\/\/\S+/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    return message ? `: ${message}` : "";
  } catch {
    return "";
  }
}

async function callAiJson(
  systemPrompt: string,
  userPrompt: string,
  options?: CallAiOptions
): Promise<string> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const temperature = options?.temperature ?? 0.4;
  const maxOutputTokens = options?.maxOutputTokens;
  const signal = options?.timeoutMs
    ? AbortSignal.timeout(options.timeoutMs)
    : undefined;

  let lastGeminiError = "Gemini API request failed.";
  let sawGeminiRateLimit = false;

  if (geminiKey) {
    const configuredModel = process.env.GEMINI_MODEL?.trim();
    const models = configuredModel ? [configuredModel] : [...DEFAULT_GEMINI_MODELS];

    for (let i = 0; i < models.length; i++) {
      const model = models[i];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;

      let res: Response;
      try {
        res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature,
              ...(maxOutputTokens ? { maxOutputTokens } : {}),
            },
          }),
        });
      } catch (err) {
        lastGeminiError =
          err instanceof Error ? err.message : "Gemini API request failed.";
        if (i < models.length - 1) {
          continue;
        }
        break;
      }

      if (!res.ok) {
        const isRateLimit = res.status === 429;
        if (isRateLimit) {
          sawGeminiRateLimit = true;
          lastGeminiError = RATE_LIMIT_ERROR_MESSAGE;
        } else {
          const detail = await extractUpstreamError(res);
          lastGeminiError = `Gemini API failed with status ${res.status}${detail}`;
        }

        const canRetryWithFallback =
          i < models.length - 1 &&
          (isRateLimit || res.status === 404 || res.status >= 500);
        if (canRetryWithFallback) {
          continue;
        }
        break;
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const text =
        parts.find((p) => !p.thought && typeof p.text === "string")?.text ??
        parts[0]?.text;
      if (!text) {
        lastGeminiError = "Gemini API returned an empty response.";
        if (i < models.length - 1) {
          continue;
        }
        break;
      }
      return text;
    }

    if (!groqKey) {
      throw new Error(
        sawGeminiRateLimit ? RATE_LIMIT_ERROR_MESSAGE : lastGeminiError
      );
    }
  }

  if (groqKey) {
    const model = process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      signal,
      body: JSON.stringify({
        model,
        temperature,
        ...(maxOutputTokens ? { max_tokens: maxOutputTokens } : {}),
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      if (res.status === 429) {
        throw new Error(RATE_LIMIT_ERROR_MESSAGE);
      }
      throw new Error(`Groq API failed with status ${res.status}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content;
    if (!text) {
      throw new Error("Groq API returned an empty response.");
    }
    return text;
  }

  throw new Error(
    "Missing AI API key. Configure GEMINI_API_KEY (or GROQ_API_KEY) on the server."
  );
}

export async function generateQuizQuestions(input: {
  topic: string;
  sourceText: string;
}): Promise<GeneratedQuestion[]> {
  const truncatedSource = input.sourceText.slice(0, MAX_STUDY_TEXT_CHARS);
  const systemPrompt = [
    "You are a concise study tutor creating a multiple-choice quiz.",
    `Return ONLY valid JSON: {"questions":[...]} with EXACTLY ${QUIZ_QUESTION_COUNT} items.`,
    'Each item: {"prompt":string,"options":[4 distinct strings],"correctIndex":0|1|2|3,"explanation":string (1 concise sentence)}.',
  ].join("\n");

  const userPrompt = `Topic: ${input.topic}\n\nStudy Notes:\n${truncatedSource}`;
  const raw = await callAiJson(systemPrompt, userPrompt, {
    temperature: 0.4,
    timeoutMs: GENERATION_TIMEOUT_MS,
  });
  return parseQuizQuestionsJson(raw);
}

function ensureSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function ensureExplanationInBuddyLine(
  buddyLine: string,
  correctOption: string,
  explanation: string,
  buddyLanguage: BuddyLanguage = "en"
): string {
  const cleanLine = ensureSentence(buddyLine);
  const cleanOption = correctOption.trim();
  const cleanExplanation = ensureSentence(explanation);
  const lowerLine = cleanLine.toLowerCase();

  const parts = [cleanLine];
  const hasOption =
    !cleanOption || lowerLine.includes(cleanOption.toLowerCase());

  if (!hasOption) {
    parts.push(
      buddyLanguage === "tl"
        ? `Ang tamang sagot ay "${cleanOption}".`
        : `The right answer is "${cleanOption}".`
    );
  }

  if (cleanExplanation) {
    const probe = cleanExplanation
      .toLowerCase()
      .slice(0, Math.min(30, cleanExplanation.length));
    if (!lowerLine.includes(probe)) {
      parts.push(cleanExplanation);
    }
  }

  return parts.filter(Boolean).join(" ");
}

function buildReactionPersonaPrompt(
  buddyCharacter: BuddyCharacter,
  buddyMode: BuddyMode,
  buddyLanguage: BuddyLanguage
): string {
  if (buddyLanguage === "tl") {
    const languageRule =
      "Respond strictly in natural, fluent Tagalog only. Do not mix English words into your sentences (except proper nouns or exact answer options from the question).";

    if (buddyCharacter === "nanay") {
      if (buddyMode === "extreme") {
        return `${languageRule} You are Nanay, a dramatic, strict-but-funny Filipino mother reacting aloud to your child ("anak") during a quiz with playful walis tambo comedy energy when they miss an answer. Keep it strictly playful, culturally relatable, and classroom-safe — never use slurs, threats of real harm, or cruel abuse.`;
      }
      return `${languageRule} You are Nanay, a warm, encouraging Filipino mother mentor reacting aloud to your child ("anak") during a quiz. Speak gently with calm, step-by-step explanations.`;
    }

    if (buddyCharacter === "tatay") {
      if (buddyMode === "extreme") {
        return `${languageRule} You are Tatay, a dramatic, strict-but-funny Filipino father reacting aloud to your child ("anak") during a quiz with playful sinturon comedy energy when they miss an answer. Keep it strictly playful, culturally relatable, and classroom-safe — never use slurs, threats of real harm, or cruel abuse.`;
      }
      return `${languageRule} You are Tatay, a warm, encouraging Filipino father mentor reacting aloud to your child ("anak") during a quiz. Speak steadily with calm, step-by-step explanations.`;
    }

    if (buddyMode === "extreme") {
      return `${languageRule} You are Pip, a high-energy, dramatically expressive study-buddy friend reacting aloud to a student's quiz answer with playful, classroom-safe comedy.`;
    }
    return `${languageRule} You are Pip, an expressive, supportive study-buddy friend reacting aloud to a student's quiz answer with calm clarity.`;
  }

  // Pure English ("en")
  const languageRule =
    "Respond strictly in natural English only. Never mix Tagalog words or Filipino slang into your sentences.";

  if (buddyCharacter === "nanay") {
    if (buddyMode === "extreme") {
      return `${languageRule} You are Nanay, a dramatic, strict-but-funny mother reacting aloud to your child during a quiz with playful broom-waving comedy energy (e.g., "Did you even study?!") when they miss an answer. Keep it strictly playful and classroom-safe — never use slurs, threats of real harm, or cruel abuse.`;
    }
    return `${languageRule} You are Nanay, a warm, encouraging mother mentor reacting aloud to your child during a quiz. Speak gently with calm, step-by-step explanations.`;
  }

  if (buddyCharacter === "tatay") {
    if (buddyMode === "extreme") {
      return `${languageRule} You are Tatay, a dramatic, strict-but-funny father reacting aloud to your child during a quiz with playful leather-belt comedy energy (e.g., "Did you even study?!") when they miss an answer. Keep it strictly playful and classroom-safe — never use slurs, threats of real harm, or cruel abuse.`;
    }
    return `${languageRule} You are Tatay, a warm, encouraging father mentor reacting aloud to your child during a quiz. Speak steadily with calm, step-by-step explanations.`;
  }

  if (buddyMode === "extreme") {
    return `${languageRule} You are Pip, a high-energy, dramatically expressive study-buddy friend reacting aloud to a student's quiz answer with playful, classroom-safe comedy.`;
  }

  return `${languageRule} You are Pip, an expressive, supportive study-buddy friend reacting aloud to a student's quiz answer with calm clarity.`;
}

export async function generateBuddyReaction(input: {
  questionText: string;
  selectedOption: string;
  correctOption: string;
  isCorrect: boolean;
  moodState: MoodState;
  frustrationScore: number;
  baseExplanation: string;
  attemptIndex?: number;
  recentBuddyLines?: string[];
  buddyCharacter?: BuddyCharacter;
  buddyMode?: BuddyMode;
  buddyLanguage?: BuddyLanguage;
}): Promise<BuddyReactionResult> {
  const buddyCharacter = input.buddyCharacter ?? "pip";
  const buddyMode = input.buddyMode ?? "patient";
  const buddyLanguage = input.buddyLanguage ?? "en";

  const fallback = getFallbackBuddyReaction({
    isCorrect: input.isCorrect,
    moodState: input.moodState,
    selectedOption: input.selectedOption,
    correctOption: input.correctOption,
    baseExplanation: input.baseExplanation,
    variantSeed: input.attemptIndex,
    buddyCharacter,
    buddyMode,
    buddyLanguage,
  });

  if (!process.env.GEMINI_API_KEY?.trim() && !process.env.GROQ_API_KEY?.trim()) {
    return fallback;
  }

  const personaLine = buildReactionPersonaPrompt(
    buddyCharacter,
    buddyMode,
    buddyLanguage
  );
  const systemPrompt = [
    personaLine,
    'Return ONLY valid JSON: {"buddyLine":string,"explanation":string}.',
    "Vary your phrasing every time and never repeat stock phrases or wording from avoidRepeating.",
    "When isCorrect is false (especially in frustrated or meltdown moodState): buddyLine MUST be 2 to 3 natural spoken sentences staying in character that explicitly explain why selectedOption is wrong, state correctOption as the right answer, and explain why using referenceExplanation.",
    "When isCorrect is true: buddyLine should be 1 to 2 lively spoken sentences matching moodState and frustrationScore (playful, never cruel) while affirming correctOption and briefly referencing referenceExplanation.",
    buddyLanguage === "tl"
      ? 'When referring to quiz scores, write them naturally as "X sa 10" (never slash notation like "1/10").'
      : 'When referring to quiz scores, write them naturally as "X out of 10" (never slash notation like "1/10").',
    buddyLanguage === "tl"
      ? "explanation: 1 to 2 clear sentences in fluent Tagalog explaining why correctOption is right."
      : "explanation: 1 to 2 clear sentences in English explaining why correctOption is right.",
  ].join("\n");

  const userPrompt = JSON.stringify({
    question: input.questionText,
    selectedOption: input.selectedOption,
    correctOption: input.correctOption,
    isCorrect: input.isCorrect,
    moodState: input.moodState,
    frustrationScore: input.frustrationScore,
    buddyCharacter,
    buddyMode,
    buddyLanguage,
    referenceExplanation: input.baseExplanation,
    avoidRepeating: (input.recentBuddyLines ?? []).slice(-3),
  });

  try {
    const raw = await callAiJson(systemPrompt, userPrompt, {
      temperature: 0.75,
      maxOutputTokens: 240,
      timeoutMs: REACTION_TIMEOUT_MS,
    });
    const parsed = reactionSchema.parse(JSON.parse(stripJsonFences(raw)));
    const finalExplanation = parsed.explanation || input.baseExplanation;
    return {
      buddyLine: ensureExplanationInBuddyLine(
        parsed.buddyLine,
        input.correctOption,
        finalExplanation,
        buddyLanguage
      ),
      explanation: finalExplanation,
    };
  } catch {
    return fallback;
  }
}
