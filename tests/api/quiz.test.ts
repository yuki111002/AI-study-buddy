import { beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

const { mockGenerateQuizQuestions, mockGenerateBuddyReaction, store, prismaMock } =
  vi.hoisted(() => {
    const store = {
      users: new Map<
        string,
        { id: string; buddyCharacter: string; buddyMode: string; buddyLanguage?: string }
      >(),
      decks: new Map<
        string,
        {
          id: string;
          userId: string;
          title: string;
          sourceSnippet: string;
          sourceText: string | null;
        }
      >(),
      questions: [] as Array<{
        id: string;
        deckId: string;
        orderIndex: number;
        prompt: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>,
      sessions: new Map<
        string,
        {
          id: string;
          userId: string;
          deckId: string;
          currentIndex: number;
          frustrationScore: number;
          peakFrustration: number;
          moodState: string;
          wrongCount: number;
          score: number;
          status: string;
          closingReaction: string | null;
          startedAt: Date;
          completedAt: Date | null;
        }
      >(),
      attempts: [] as Array<{
        id: string;
        sessionId: string;
        questionId: string;
        selectedIndex: number;
        isCorrect: boolean;
        frustrationAfter: number;
        moodAfter: string;
        buddyLine: string;
        explanation: string;
        createdAt: Date;
      }>,
    };

    const prismaMock = {
      studyDeck: {
        create: vi.fn(
          async ({
            data,
          }: {
            data: {
              userId: string;
              title: string;
              sourceSnippet: string;
              sourceText?: string | null;
              questions: {
                create: Array<{
                  orderIndex: number;
                  prompt: string;
                  options: string[];
                  correctIndex: number;
                  explanation: string;
                }>;
              };
            };
          }) => {
            const deckId = `deck_${store.decks.size + 1}`;
            store.decks.set(deckId, {
              id: deckId,
              userId: data.userId,
              title: data.title,
              sourceSnippet: data.sourceSnippet,
              sourceText: data.sourceText ?? null,
            });
            for (const q of data.questions.create) {
              store.questions.push({
                id: `q_${store.questions.length + 1}`,
                deckId,
                ...q,
              });
            }
            return store.decks.get(deckId);
          }
        ),
      },
      quizSession: {
        create: vi.fn(
          async ({ data }: { data: { userId: string; deckId: string } }) => {
            const id = `sess_${store.sessions.size + 1}`;
            const session = {
              id,
              userId: data.userId,
              deckId: data.deckId,
              currentIndex: 0,
              frustrationScore: 0,
              peakFrustration: 0,
              moodState: "chill",
              wrongCount: 0,
              score: 0,
              status: "in_progress",
              closingReaction: null,
              startedAt: new Date(),
              completedAt: null,
            };
            store.sessions.set(id, session);
            return session;
          }
        ),
        findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
          const session = store.sessions.get(where.id);
          if (!session) return null;
          const deck = store.decks.get(session.deckId)!;
          const questions = store.questions
            .filter((q) => q.deckId === session.deckId)
            .sort((a, b) => a.orderIndex - b.orderIndex);
          const attempts = store.attempts
            .filter((a) => a.sessionId === session.id)
            .map((a) => ({
              ...a,
              question: questions.find((q) => q.id === a.questionId)!,
            }));
          const userPrefs = store.users.get(session.userId) ?? {
            id: session.userId,
            buddyCharacter: "pip",
            buddyMode: "patient",
            buddyLanguage: "en",
          };
          return {
            ...session,
            user: userPrefs,
            deck: { ...deck, questions },
            attempts,
          };
        }),
        update: vi.fn(
          async ({
            where,
            data,
          }: {
            where: { id: string };
            data: Record<string, unknown>;
          }) => {
            const session = store.sessions.get(where.id)!;
            const updated = { ...session, ...data };
            store.sessions.set(where.id, updated);
            return updated;
          }
        ),
        updateMany: vi.fn(
          async ({
            where,
            data,
          }: {
            where: { id: string; status?: string; currentIndex?: number };
            data: Record<string, unknown>;
          }) => {
            const session = store.sessions.get(where.id);
            if (!session) return { count: 0 };
            if (where.status !== undefined && session.status !== where.status) {
              return { count: 0 };
            }
            if (
              where.currentIndex !== undefined &&
              session.currentIndex !== where.currentIndex
            ) {
              return { count: 0 };
            }
            store.sessions.set(where.id, { ...session, ...data });
            return { count: 1 };
          }
        ),
      },
      questionAttempt: {
        create: vi.fn(
          async ({
            data,
          }: {
            data: {
              sessionId: string;
              questionId: string;
              selectedIndex: number;
              isCorrect: boolean;
              frustrationAfter: number;
              moodAfter: string;
              buddyLine: string;
              explanation: string;
            };
          }) => {
            if (
              store.attempts.some(
                (a) =>
                  a.sessionId === data.sessionId &&
                  a.questionId === data.questionId
              )
            ) {
              const err = Object.assign(new Error("Unique constraint failed"), {
                code: "P2002",
              });
              throw err;
            }
            const attempt = {
              id: `att_${store.attempts.length + 1}`,
              createdAt: new Date(),
              ...data,
            };
            store.attempts.push(attempt);
            return attempt;
          }
        ),
      },
      $transaction: vi.fn(
        async (fn: (tx: typeof prismaMock) => Promise<unknown>) => fn(prismaMock)
      ),
    };

    return {
      mockGenerateQuizQuestions: vi.fn(),
      mockGenerateBuddyReaction: vi.fn(),
      store,
      prismaMock,
    };
  });

vi.mock("@/lib/ai", () => ({
  generateQuizQuestions: (...args: unknown[]) =>
    mockGenerateQuizQuestions(...args),
  generateBuddyReaction: (...args: unknown[]) =>
    mockGenerateBuddyReaction(...args),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

import { POST as generatePost } from "@/app/api/quiz/generate/route";
import { GET as sessionGet } from "@/app/api/quiz/[sessionId]/route";
import { POST as answerPost } from "@/app/api/quiz/[sessionId]/answer/route";
import { GET as resultsGet } from "@/app/api/quiz/[sessionId]/results/route";

function makeTenGeneratedQuestions() {
  return Array.from({ length: 10 }, (_, idx) => ({
    prompt: `Question ${idx + 1}`,
    options: ["Alpha", "Beta", "Gamma", "Delta"] as [string, string, string, string],
    correctIndex: 1,
    explanation: `Beta is correct for Q${idx + 1}.`,
  }));
}

async function authCookie(userId = "user_1") {
  const token = await signSessionToken({
    userId,
    email: `${userId}@example.com`,
    name: "Student",
  });
  return `${SESSION_COOKIE_NAME}=${token}`;
}

describe("quiz lifecycle API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.users.clear();
    store.decks.clear();
    store.questions = [];
    store.sessions.clear();
    store.attempts = [];
  });

  it("generates a 10-question deck and initial session, and rejects AI errors without DB writes", async () => {
    const cookie = await authCookie("user_1");

    const badReq = await generatePost(
      new Request("http://localhost/api/quiz/generate", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "Bio", notes: "   " }),
      })
    );
    expect(badReq.status).toBe(400);

    mockGenerateQuizQuestions.mockRejectedValueOnce(new Error("AI malformed JSON"));
    const aiFail = await generatePost(
      new Request("http://localhost/api/quiz/generate", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "Bio", notes: "Valid study notes here." }),
      })
    );
    expect(aiFail.status).toBe(502);
    expect(store.decks.size).toBe(0);

    mockGenerateQuizQuestions.mockResolvedValueOnce(makeTenGeneratedQuestions());
    const form = new FormData();
    form.set("topic", "Biology");
    form.set(
      "file",
      new File(["Cells contain mitochondria and ribosomes."], "notes.txt", {
        type: "text/plain",
      })
    );

    const okRes = await generatePost(
      new Request("http://localhost/api/quiz/generate", {
        method: "POST",
        headers: { cookie },
        body: form,
      })
    );
    expect(okRes.status).toBe(201);
    const created = await okRes.json();
    expect(created.questionCount).toBe(10);
    expect(created.sessionId).toBe("sess_1");
    expect(store.questions).toHaveLength(10);
    expect(store.decks.get("deck_1")?.sourceText).toBe(
      "Cells contain mitochondria and ribosomes."
    );
  });

  it("fetches current question without leaking correctIndex or explanation, and blocks cross-user access", async () => {
    const ownerCookie = await authCookie("user_1");
    const otherCookie = await authCookie("user_2");

    mockGenerateQuizQuestions.mockResolvedValueOnce(makeTenGeneratedQuestions());
    await generatePost(
      new Request("http://localhost/api/quiz/generate", {
        method: "POST",
        headers: { cookie: ownerCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "Bio", notes: "Mitochondria make ATP." }),
      })
    );

    const forbidden = await sessionGet(
      new Request("http://localhost/api/quiz/sess_1", {
        headers: { cookie: otherCookie },
      }),
      { params: Promise.resolve({ sessionId: "sess_1" }) }
    );
    expect(forbidden.status).toBe(404);

    const ok = await sessionGet(
      new Request("http://localhost/api/quiz/sess_1", {
        headers: { cookie: ownerCookie },
      }),
      { params: Promise.resolve({ sessionId: "sess_1" }) }
    );
    expect(ok.status).toBe(200);
    const data = await ok.json();
    expect(data.currentQuestion.prompt).toBe("Question 1");
    expect(data.currentQuestion.correctIndex).toBeUndefined();
    expect(data.currentQuestion.explanation).toBeUndefined();
  });

  it("grades answers, tracks frustration/mood, blocks duplicate answers, completes at Q10, and serves results", async () => {
    const cookie = await authCookie("user_1");
    mockGenerateQuizQuestions.mockResolvedValueOnce(makeTenGeneratedQuestions());
    await generatePost(
      new Request("http://localhost/api/quiz/generate", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "Bio", notes: "Mitochondria make ATP." }),
      })
    );

    mockGenerateBuddyReaction.mockResolvedValue({
      buddyLine: "Come on, you know this!",
      explanation: "Beta is correct.",
    });

    // Wrong answer on Q1 (patient mode) -> frustration 0 -> 10 (chill)
    const q1 = store.questions[0];
    const wrongRes = await answerPost(
      new Request("http://localhost/api/quiz/sess_1/answer", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: q1.id, selectedIndex: 0 }),
      }),
      { params: Promise.resolve({ sessionId: "sess_1" }) }
    );
    expect(wrongRes.status).toBe(200);
    const wrongData = await wrongRes.json();
    expect(wrongData.isCorrect).toBe(false);
    expect(wrongData.frustrationScore).toBe(10);
    expect(wrongData.peakFrustration).toBe(10);
    expect(wrongData.moodState).toBe("chill");
    expect(wrongData.buddyCharacter).toBe("pip");
    expect(wrongData.buddyMode).toBe("patient");
    expect(wrongData.buddyLine).toBe("Come on, you know this!");
    expect(wrongData.nextQuestion).toEqual({
      id: store.questions[1].id,
      orderIndex: 1,
      prompt: "Question 2",
      options: ["Alpha", "Beta", "Gamma", "Delta"],
    });
    expect(wrongData.nextQuestion.correctIndex).toBeUndefined();
    expect(wrongData.nextQuestion.explanation).toBeUndefined();

    // Duplicate answer on Q1 -> 409 Conflict
    const dupRes = await answerPost(
      new Request("http://localhost/api/quiz/sess_1/answer", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: q1.id, selectedIndex: 1 }),
      }),
      { params: Promise.resolve({ sessionId: "sess_1" }) }
    );
    expect(dupRes.status).toBe(409);

    // Correct answer on Q2 -> frustration 10 -> 0 (chill), visualMood happy, peak stays 10
    const q2 = store.questions[1];
    const rightRes = await answerPost(
      new Request("http://localhost/api/quiz/sess_1/answer", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: q2.id, selectedIndex: 1 }),
      }),
      { params: Promise.resolve({ sessionId: "sess_1" }) }
    );
    const rightData = await rightRes.json();
    expect(rightData.isCorrect).toBe(true);
    expect(rightData.frustrationScore).toBe(0);
    expect(rightData.peakFrustration).toBe(10);
    expect(rightData.moodState).toBe("chill");
    expect(rightData.visualMood).toBe("happy");

    // Answer remaining Q3..Q10 correctly
    for (let i = 2; i < 10; i++) {
      const q = store.questions[i];
      const res = await answerPost(
        new Request("http://localhost/api/quiz/sess_1/answer", {
          method: "POST",
          headers: { cookie, "Content-Type": "application/json" },
          body: JSON.stringify({ questionId: q.id, selectedIndex: 1 }),
        }),
        { params: Promise.resolve({ sessionId: "sess_1" }) }
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      if (i === 9) {
        expect(body.isCompleted).toBe(true);
        expect(body.nextQuestion).toBeNull();
      } else {
        expect(body.nextQuestion.id).toBe(store.questions[i + 1].id);
        expect(body.nextQuestion.correctIndex).toBeUndefined();
        expect(body.nextQuestion.explanation).toBeUndefined();
      }
    }

    // Extra answer after completion -> 409
    const afterComplete = await answerPost(
      new Request("http://localhost/api/quiz/sess_1/answer", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: store.questions[9].id, selectedIndex: 1 }),
      }),
      { params: Promise.resolve({ sessionId: "sess_1" }) }
    );
    expect(afterComplete.status).toBe(409);

    // Results route
    const resultsRes = await resultsGet(
      new Request("http://localhost/api/quiz/sess_1/results", {
        headers: { cookie },
      }),
      { params: Promise.resolve({ sessionId: "sess_1" }) }
    );
    expect(resultsRes.status).toBe(200);
    const results = await resultsRes.json();
    expect(results.score).toBe(9);
    expect(results.peakFrustration).toBe(10);
    expect(results.buddyCharacter).toBe("pip");
    expect(results.buddyMode).toBe("patient");
    expect(results.attempts).toHaveLength(10);
    expect(results.closingReaction.line.length).toBeGreaterThan(5);
  });

  it("passes user buddyCharacter and buddyMode through quiz, answer (+25 in extreme), and results routes", async () => {
    store.users.set("user_extreme", {
      id: "user_extreme",
      buddyCharacter: "nanay",
      buddyMode: "extreme",
      buddyLanguage: "tl",
    });
    const cookie = await authCookie("user_extreme");

    mockGenerateQuizQuestions.mockResolvedValueOnce(makeTenGeneratedQuestions());
    await generatePost(
      new Request("http://localhost/api/quiz/generate", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "Bio", notes: "Mitochondria make ATP." }),
      })
    );

    const getRes = await sessionGet(
      new Request("http://localhost/api/quiz/sess_1", {
        headers: { cookie },
      }),
      { params: Promise.resolve({ sessionId: "sess_1" }) }
    );
    const getData = await getRes.json();
    expect(getData.buddyCharacter).toBe("nanay");
    expect(getData.buddyMode).toBe("extreme");
    expect(getData.buddyLanguage).toBe("tl");

    mockGenerateBuddyReaction.mockResolvedValueOnce({
      buddyLine: "Anak, hindi ka ba nag-aral?! Beta ang tamang sagot.",
      explanation: "Beta is correct.",
    });

    const ansRes = await answerPost(
      new Request("http://localhost/api/quiz/sess_1/answer", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: store.questions[0].id, selectedIndex: 0 }),
      }),
      { params: Promise.resolve({ sessionId: "sess_1" }) }
    );
    const ansData = await ansRes.json();
    expect(ansData.frustrationScore).toBe(25);
    expect(ansData.moodState).toBe("annoyed");
    expect(ansData.buddyCharacter).toBe("nanay");
    expect(ansData.buddyMode).toBe("extreme");
    expect(ansData.buddyLanguage).toBe("tl");
    expect(mockGenerateBuddyReaction).toHaveBeenCalledWith(
      expect.objectContaining({
        buddyCharacter: "nanay",
        buddyMode: "extreme",
        buddyLanguage: "tl",
      })
    );

    const resResults = await resultsGet(
      new Request("http://localhost/api/quiz/sess_1/results", {
        headers: { cookie },
      }),
      { params: Promise.resolve({ sessionId: "sess_1" }) }
    );
    const resData = await resResults.json();
    expect(resData.buddyCharacter).toBe("nanay");
    expect(resData.buddyMode).toBe("extreme");
    expect(resData.buddyLanguage).toBe("tl");
  });

  it("enforces 401 unauth, wrong-step 400, cross-user 404 on answer/results, oversized file 400, and concurrent double-submit 409", async () => {
    const ownerCookie = await authCookie("user_1");
    const otherCookie = await authCookie("user_2");

    // Unauthenticated requests
    expect(
      (
        await generatePost(
          new Request("http://localhost/api/quiz/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ topic: "Bio", notes: "Notes" }),
          })
        )
      ).status
    ).toBe(401);

    // Oversized file upload (>4 MB) rejected with 400
    const bigForm = new FormData();
    bigForm.set("topic", "Big File");
    bigForm.set(
      "file",
      new File([new Uint8Array(4 * 1024 * 1024 + 10)], "big.txt", {
        type: "text/plain",
      })
    );
    expect(
      (
        await generatePost(
          new Request("http://localhost/api/quiz/generate", {
            method: "POST",
            headers: { cookie: ownerCookie },
            body: bigForm,
          })
        )
      ).status
    ).toBe(400);

    // Create a valid session
    mockGenerateQuizQuestions.mockResolvedValueOnce(makeTenGeneratedQuestions());
    await generatePost(
      new Request("http://localhost/api/quiz/generate", {
        method: "POST",
        headers: { cookie: ownerCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "Bio", notes: "Mitochondria make ATP." }),
      })
    );

    // Cross-user 404 on answer and results
    expect(
      (
        await answerPost(
          new Request("http://localhost/api/quiz/sess_1/answer", {
            method: "POST",
            headers: { cookie: otherCookie, "Content-Type": "application/json" },
            body: JSON.stringify({
              questionId: store.questions[0].id,
              selectedIndex: 1,
            }),
          }),
          { params: Promise.resolve({ sessionId: "sess_1" }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await resultsGet(
          new Request("http://localhost/api/quiz/sess_1/results", {
            headers: { cookie: otherCookie },
          }),
          { params: Promise.resolve({ sessionId: "sess_1" }) }
        )
      ).status
    ).toBe(404);

    // Wrong-step questionId (Q2 before Q1) -> 400
    expect(
      (
        await answerPost(
          new Request("http://localhost/api/quiz/sess_1/answer", {
            method: "POST",
            headers: { cookie: ownerCookie, "Content-Type": "application/json" },
            body: JSON.stringify({
              questionId: store.questions[1].id,
              selectedIndex: 1,
            }),
          }),
          { params: Promise.resolve({ sessionId: "sess_1" }) }
        )
      ).status
    ).toBe(400);

    // Concurrent double-submit on Q1 -> one 200, one 409 (not 500!)
    mockGenerateBuddyReaction.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 15));
      return { buddyLine: "Nice!", explanation: "Beta is right." };
    });

    const [r1, r2] = await Promise.all([
      answerPost(
        new Request("http://localhost/api/quiz/sess_1/answer", {
          method: "POST",
          headers: { cookie: ownerCookie, "Content-Type": "application/json" },
          body: JSON.stringify({
            questionId: store.questions[0].id,
            selectedIndex: 1,
          }),
        }),
        { params: Promise.resolve({ sessionId: "sess_1" }) }
      ),
      answerPost(
        new Request("http://localhost/api/quiz/sess_1/answer", {
          method: "POST",
          headers: { cookie: ownerCookie, "Content-Type": "application/json" },
          body: JSON.stringify({
            questionId: store.questions[0].id,
            selectedIndex: 1,
          }),
        }),
        { params: Promise.resolve({ sessionId: "sess_1" }) }
      ),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);
  });

  it("sanitizes script/HTML tags out of quiz topic titles and rejects script-only topics", async () => {
    const cookie = await authCookie("user_1");

    const scriptOnly = await generatePost(
      new Request("http://localhost/api/quiz/generate", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "<script>alert(1)</script>",
          notes: "Mitochondria make ATP.",
        }),
      })
    );
    expect(scriptOnly.status).toBe(400);

    mockGenerateQuizQuestions.mockResolvedValueOnce(makeTenGeneratedQuestions());
    const mixed = await generatePost(
      new Request("http://localhost/api/quiz/generate", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: '<script>evil()</script>Cell <b>Biology</b>',
          notes: "Mitochondria make ATP.",
        }),
      })
    );
    expect(mixed.status).toBe(201);
    expect(store.decks.get("deck_1")?.title).toBe("Cell Biology");
  });
});
