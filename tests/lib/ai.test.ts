import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  generateBuddyReaction,
  generateQuizQuestions,
  parseQuizQuestionsJson,
} from "@/lib/ai";

function makeValidTenQuestions() {
  return Array.from({ length: 10 }, (_, idx) => ({
    prompt: `Question ${idx + 1}: What is concept ${idx + 1}?`,
    options: [
      `Option A ${idx}`,
      `Option B ${idx}`,
      `Option C ${idx}`,
      `Option D ${idx}`,
    ],
    correctIndex: idx % 4,
    explanation: `Explanation for question ${idx + 1}.`,
  }));
}

describe("server-side AI service", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("parses valid 10-question JSON including markdown code fences", () => {
    const fenced = "```json\n" + JSON.stringify(makeValidTenQuestions()) + "\n```";
    const parsed = parseQuizQuestionsJson(fenced);
    expect(parsed).toHaveLength(10);
    expect(parsed[0].options).toHaveLength(4);
    expect(parsed[0].correctIndex).toBe(0);
  });

  it("rejects AI output that does not contain exactly 10 questions", () => {
    const nine = makeValidTenQuestions().slice(0, 9);
    expect(() => parseQuizQuestionsJson(JSON.stringify(nine))).toThrow();
  });

  it("rejects questions with invalid option count or out-of-range correctIndex", () => {
    const invalid = makeValidTenQuestions();
    invalid[0].correctIndex = 5;
    expect(() => parseQuizQuestionsJson(JSON.stringify(invalid))).toThrow();
  });

  it("calls Gemini when GEMINI_API_KEY is configured", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(makeValidTenQuestions()) }],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const questions = await generateQuizQuestions({
      topic: "Cell Biology",
      sourceText: "Mitochondria make ATP. Ribosomes build proteins.",
    });

    expect(questions).toHaveLength(10);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "generativelanguage.googleapis.com"
    );
  });

  it("falls back to Groq when GEMINI_API_KEY is unset and GROQ_API_KEY is set", async () => {
    process.env.GROQ_API_KEY = "test-groq-key";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({ questions: makeValidTenQuestions() }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const questions = await generateQuizQuestions({
      topic: "Networking",
      sourceText: "TCP is connection-oriented; UDP is connectionless.",
    });

    expect(questions).toHaveLength(10);
    expect(String(fetchMock.mock.calls[0][0])).toContain("api.groq.com");
  });

  it("throws a clear error when neither GEMINI_API_KEY nor GROQ_API_KEY is set", async () => {
    await expect(
      generateQuizQuestions({
        topic: "History",
        sourceText: "Some study notes.",
      })
    ).rejects.toThrow(/GEMINI_API_KEY|GROQ_API_KEY/i);
  });

  it("generates mood-aware friend reaction and explanation via AI", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      buddyLine: "Bro, we literally just read that ATP comes from mitochondria!",
                      explanation: "Mitochondria are the powerhouse responsible for ATP synthesis.",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const reaction = await generateBuddyReaction({
      questionText: "Which organelle produces ATP?",
      selectedOption: "Golgi apparatus",
      correctOption: "Mitochondria",
      isCorrect: false,
      moodState: "frustrated",
      frustrationScore: 60,
      baseExplanation: "Mitochondria synthesize ATP.",
    });

    expect(reaction.buddyLine).toContain("ATP");
    expect(reaction.explanation).toContain("Mitochondria");
    const requestBody = String(fetchMock.mock.calls[0][1]?.body ?? "");
    expect(requestBody).toContain("frustrated");
    expect(requestBody).toContain("60");
  });

  it("falls back cleanly to mood-appropriate line when AI reaction fails", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("timeout"));

    const reaction = await generateBuddyReaction({
      questionText: "What is 2+2?",
      selectedOption: "5",
      correctOption: "4",
      isCorrect: false,
      moodState: "meltdown",
      frustrationScore: 80,
      baseExplanation: "2 plus 2 equals 4.",
    });

    expect(reaction.buddyLine.length).toBeGreaterThan(5);
    expect(reaction.explanation).toBe("2 plus 2 equals 4.");
  });
});
