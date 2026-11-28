import { z } from "zod";
import { QUIZ_QUESTION_COUNT, type MoodState } from "./frustration";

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
  buddyLine: z.string().trim().min(3).max(280),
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

async function callAiJson(systemPrompt: string, userPrompt: string): Promise<string> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();

  if (geminiKey) {
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.4,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini API failed with status ${res.status}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error("Gemini API returned an empty response.");
    }
    return text;
  }

  if (groqKey) {
    const model = process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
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
  const truncatedSource = input.sourceText.slice(0, 12000);
  const systemPrompt = [
    "You are an expert study tutor generating a multiple-choice quiz.",
    `Return ONLY valid JSON: an object {"questions": [...]} with EXACTLY ${QUIZ_QUESTION_COUNT} items.`,
    "Each item must have:",
    '- "prompt": string (clear question)',
    '- "options": array of exactly 4 distinct answer strings',
    '- "correctIndex": integer 0, 1, 2, or 3',
    '- "explanation": string (1-2 concise sentences explaining why the correct answer is right)',
  ].join("\n");

  const userPrompt = `Topic: ${input.topic}\n\nStudy Notes:\n${truncatedSource}`;
  const raw = await callAiJson(systemPrompt, userPrompt);
  return parseQuizQuestionsJson(raw);
}

const FALLBACK_WRONG_LINES: Record<MoodState, string> = {
  chill: "Ooh, close one! Shake it off — let's lock in the right answer.",
  annoyed: "Wait a second... didn't we just go over this?! Read the explanation!",
  stressed: "Okay my palms are sweating now — please tell me you remember the next one!",
  frustrated: "Seriously?! You're pushing my blood pressure into orbit right now!",
  meltdown: "I AM SPIRALING! Please read the notes before my study-spirit soul leaves my body!",
};

const FALLBACK_RIGHT_LINES: Record<MoodState, string> = {
  chill: "Clean hit! Easy money, keep rolling.",
  annoyed: "FINALLY! Okay, I forgive you a little bit.",
  stressed: "Phew! Thank goodness — my heart rate is coming back down.",
  frustrated: "YES! That's what I'm talking about! Keep that streak alive!",
  meltdown: "OH THANK GOODNESS YOU GOT ONE RIGHT! Don't stop now!",
};

export async function generateBuddyReaction(input: {
  questionText: string;
  selectedOption: string;
  correctOption: string;
  isCorrect: boolean;
  moodState: MoodState;
  frustrationScore: number;
  baseExplanation: string;
}): Promise<BuddyReactionResult> {
  const fallback: BuddyReactionResult = {
    buddyLine: input.isCorrect
      ? FALLBACK_RIGHT_LINES[input.moodState]
      : FALLBACK_WRONG_LINES[input.moodState],
    explanation: input.baseExplanation,
  };

  if (!process.env.GEMINI_API_KEY?.trim() && !process.env.GROQ_API_KEY?.trim()) {
    return fallback;
  }

  const systemPrompt = [
    "You are a witty, expressive study-buddy friend sitting in the corner of a student's quiz screen.",
    "Return ONLY valid JSON: {\"buddyLine\": string, \"explanation\": string}.",
    "buddyLine: 1 short punchy spoken sentence (max 22 words) matching the current moodState and frustrationScore (0-100). Playful friend banter, never cruel or abusive.",
    "explanation: 1-2 clear sentences teaching why the correct option is right.",
  ].join("\n");

  const userPrompt = JSON.stringify({
    question: input.questionText,
    studentPicked: input.selectedOption,
    correctAnswer: input.correctOption,
    isCorrect: input.isCorrect,
    moodState: input.moodState,
    frustrationScore: input.frustrationScore,
    referenceExplanation: input.baseExplanation,
  });

  try {
    const raw = await callAiJson(systemPrompt, userPrompt);
    const parsed = reactionSchema.parse(JSON.parse(stripJsonFences(raw)));
    return parsed;
  } catch {
    return fallback;
  }
}
