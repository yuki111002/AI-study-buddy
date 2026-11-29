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
    delete process.env.GEMINI_MODEL;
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
    const calledUrl = String(fetchMock.mock.calls[0][0]);
    expect(calledUrl).toContain("generativelanguage.googleapis.com");
    expect(calledUrl).toContain("models/gemini-3.5-flash-lite:generateContent");
  });

  it("caps sourceText sent to AI at 8,000 characters for fast generation", async () => {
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

    const longSource = "A".repeat(12000);
    await generateQuizQuestions({ topic: "Biology", sourceText: longSource });

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body ?? "{}"));
    const sentPrompt = String(body.contents?.[0]?.parts?.[0]?.text ?? "");
    expect(sentPrompt.length).toBeLessThan(8200);
  });

  it("falls back to secondary Gemini model when default model returns 503 or 404", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 503, message: "High demand, try again later." },
          }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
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
      sourceText: "Mitochondria make ATP.",
    });

    expect(questions).toHaveLength(10);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain("gemini-3.5-flash-lite");
    expect(String(fetchMock.mock.calls[1][0])).toContain("gemini-3.1-flash-lite");
  });

  it("falls back through Gemini backup models on 429 and 5xx errors", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 429,
              message:
                "Quota exceeded for https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite",
            },
          }),
          { status: 429, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 500, message: "Internal error" } }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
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
      sourceText: "Mitochondria make ATP.",
    });

    expect(questions).toHaveLength(10);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[0][0])).toContain("gemini-3.5-flash-lite");
    expect(String(fetchMock.mock.calls[1][0])).toContain("gemini-3.1-flash-lite");
    expect(String(fetchMock.mock.calls[2][0])).toContain("gemini-3.8-flash");
  });

  it("falls back to Groq when all Gemini models hit 429 and GROQ_API_KEY is set", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.GROQ_API_KEY = "test-groq-key";
    const rateLimitRes = () =>
      new Response(
        JSON.stringify({ error: { code: 429, message: "Quota exceeded" } }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(rateLimitRes())
      .mockResolvedValueOnce(rateLimitRes())
      .mockResolvedValueOnce(rateLimitRes())
      .mockResolvedValueOnce(rateLimitRes())
      .mockResolvedValueOnce(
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
      sourceText: "TCP is reliable; UDP is fast.",
    });

    expect(questions).toHaveLength(10);
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(String(fetchMock.mock.calls[3][0])).toContain("gemini-3.6-flash");
    expect(String(fetchMock.mock.calls[4][0])).toContain("api.groq.com");
  });

  it("throws a clean user-friendly rate limit message without raw Google URLs when all models hit 429", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 429,
            message:
              "You exceeded your current quota. See https://generativelanguage.googleapis.com/quota for details.",
          },
        }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      )
    );

    let thrown: Error | null = null;
    try {
      await generateQuizQuestions({
        topic: "History",
        sourceText: "Notes here.",
      });
    } catch (err) {
      thrown = err as Error;
    }

    expect(thrown).not.toBeNull();
    expect(thrown?.message).toMatch(/rate limit/i);
    expect(thrown?.message).not.toContain("generativelanguage.googleapis.com");
  });

  it("surfaces upstream Gemini error message when request fails", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.GEMINI_MODEL = "gemini-2.5-flash";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: 404,
            message: "This model models/gemini-2.5-flash is no longer available to new users.",
          },
        }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      )
    );

    await expect(
      generateQuizQuestions({
        topic: "El Filibusterismo",
        sourceText: "Simoun returns to Manila disguised as a jeweler.",
      })
    ).rejects.toThrow(/404.*no longer available to new users/i);
  });

  it("skips thought parts and extracts the JSON text part from Gemini responses", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: "Let me plan 10 questions carefully...", thought: true },
                  { text: JSON.stringify({ questions: makeValidTenQuestions() }) },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const questions = await generateQuizQuestions({
      topic: "Cell Biology",
      sourceText: "Mitochondria make ATP.",
    });

    expect(questions).toHaveLength(10);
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
      attemptIndex: 3,
      recentBuddyLines: ["Come on, you already knew that one!"],
    });

    expect(reaction.buddyLine).toContain("ATP");
    expect(reaction.explanation).toContain("Mitochondria");
    const requestInit = fetchMock.mock.calls[0][1];
    const requestBody = String(requestInit?.body ?? "");
    const parsedBody = JSON.parse(requestBody);
    const systemText = String(parsedBody.systemInstruction?.parts?.[0]?.text ?? "");
    expect(requestBody).toContain("frustrated");
    expect(requestBody).toContain("60");
    expect(requestBody).toContain("Golgi apparatus");
    expect(requestBody).toContain("Mitochondria");
    expect(requestBody).toContain("Come on, you already knew that one!");
    expect(systemText).toMatch(/2.*3.*sentences/i);
    expect(systemText).toMatch(/never repeat|vary/i);
    expect(parsedBody.generationConfig?.maxOutputTokens).toBeLessThanOrEqual(240);
    expect(requestInit?.signal).toBeDefined();
  });

  it("falls back cleanly to varied meltdown explanation with correct answer when AI reaction fails", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    vi.spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new Error("timeout"))
      .mockRejectedValueOnce(new Error("timeout"));

    const r1 = await generateBuddyReaction({
      questionText: "What is 2+2?",
      selectedOption: "5",
      correctOption: "4",
      isCorrect: false,
      moodState: "meltdown",
      frustrationScore: 80,
      baseExplanation: "2 plus 2 equals 4.",
      attemptIndex: 4,
    });

    const r2 = await generateBuddyReaction({
      questionText: "What is 3+3?",
      selectedOption: "7",
      correctOption: "6",
      isCorrect: false,
      moodState: "meltdown",
      frustrationScore: 100,
      baseExplanation: "3 plus 3 equals 6.",
      attemptIndex: 5,
    });

    expect(r1.buddyLine).toContain("5");
    expect(r1.buddyLine).toContain("4");
    expect(r1.buddyLine).toContain("2 plus 2 equals 4.");
    expect(r2.buddyLine).toContain("7");
    expect(r2.buddyLine).toContain("6");
    expect(r1.buddyLine).not.toBe(r2.buddyLine);
    expect(r1.explanation).toBe("2 plus 2 equals 4.");
  });

  it("always includes correctOption and explanation in Pip's buddyLine even if AI omits them or fails on a right answer", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        buddyLine: "Oof, wrong pick! Try harder next time.",
                        explanation: "Photosynthesis takes place in chloroplasts.",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockRejectedValueOnce(new Error("timeout"));

    const aiOmitted = await generateBuddyReaction({
      questionText: "Where does photosynthesis occur?",
      selectedOption: "Ribosome",
      correctOption: "Chloroplast",
      isCorrect: false,
      moodState: "annoyed",
      frustrationScore: 20,
      baseExplanation: "Photosynthesis takes place in chloroplasts.",
    });

    expect(aiOmitted.buddyLine).toContain("Chloroplast");
    expect(aiOmitted.buddyLine).toContain("Photosynthesis takes place in chloroplasts.");

    const rightFallback = await generateBuddyReaction({
      questionText: "Where does photosynthesis occur?",
      selectedOption: "Chloroplast",
      correctOption: "Chloroplast",
      isCorrect: true,
      moodState: "chill",
      frustrationScore: 0,
      baseExplanation: "Photosynthesis takes place in chloroplasts.",
    });

    expect(rightFallback.buddyLine).toContain("Chloroplast");
    expect(rightFallback.buddyLine).toContain("Photosynthesis takes place in chloroplasts.");
  });

  it("tailors system prompts for pure English (en) vs pure Tagalog (tl) with zero Taglish", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    const mockOk = () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      buddyLine:
                        "Not Madrid — Ghent is the right answer! Rizal published it in Ghent in 1891.",
                      explanation: "Rizal published El Filibusterismo in Ghent in 1891.",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      );

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(mockOk())
      .mockResolvedValueOnce(mockOk())
      .mockResolvedValueOnce(mockOk());

    await generateBuddyReaction({
      questionText: "Where was El Filibusterismo published?",
      selectedOption: "Madrid",
      correctOption: "Ghent",
      isCorrect: false,
      moodState: "annoyed",
      frustrationScore: 20,
      baseExplanation: "Rizal published El Filibusterismo in Ghent in 1891.",
      buddyCharacter: "nanay",
      buddyMode: "patient",
      buddyLanguage: "en",
    });

    await generateBuddyReaction({
      questionText: "Where was El Filibusterismo published?",
      selectedOption: "Madrid",
      correctOption: "Ghent",
      isCorrect: false,
      moodState: "meltdown",
      frustrationScore: 100,
      baseExplanation: "Rizal published El Filibusterismo in Ghent in 1891.",
      buddyCharacter: "nanay",
      buddyMode: "extreme",
      buddyLanguage: "en",
    });

    await generateBuddyReaction({
      questionText: "Where was El Filibusterismo published?",
      selectedOption: "Madrid",
      correctOption: "Ghent",
      isCorrect: false,
      moodState: "meltdown",
      frustrationScore: 100,
      baseExplanation: "Inilathala ni Rizal ang El Filibusterismo sa Ghent noong 1891.",
      buddyCharacter: "tatay",
      buddyMode: "extreme",
      buddyLanguage: "tl",
    });

    const nanayPatientEnSys = String(
      JSON.parse(String(fetchMock.mock.calls[0][1]?.body ?? "{}"))
        .systemInstruction?.parts?.[0]?.text ?? ""
    );
    const nanayExtremeEnSys = String(
      JSON.parse(String(fetchMock.mock.calls[1][1]?.body ?? "{}"))
        .systemInstruction?.parts?.[0]?.text ?? ""
    );
    const tatayExtremeTlSys = String(
      JSON.parse(String(fetchMock.mock.calls[2][1]?.body ?? "{}"))
        .systemInstruction?.parts?.[0]?.text ?? ""
    );

    expect(nanayPatientEnSys.toLowerCase()).toContain("nanay");
    expect(nanayPatientEnSys.toLowerCase()).toContain("english");
    expect(nanayPatientEnSys.toLowerCase()).not.toContain("taglish");
    expect(nanayPatientEnSys.toLowerCase()).not.toContain("anak");
    expect(nanayPatientEnSys).toContain("X out of 10");

    expect(nanayExtremeEnSys.toLowerCase()).toContain("english");
    expect(nanayExtremeEnSys.toLowerCase()).not.toContain("taglish");
    expect(nanayExtremeEnSys.toLowerCase()).not.toContain("walis tambo");

    expect(tatayExtremeTlSys.toLowerCase()).toContain("tatay");
    expect(tatayExtremeTlSys.toLowerCase()).toContain("tagalog");
    expect(tatayExtremeTlSys.toLowerCase()).not.toContain("taglish");
    expect(tatayExtremeTlSys.toLowerCase()).not.toContain("leather belt");
    expect(tatayExtremeTlSys).toContain("X sa 10");
  });
});
