import { beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

const { mockGenerateQuizQuestions, store, prismaMock } = vi.hoisted(() => {
  const store = {
    decks: new Map<
      string,
      {
        id: string;
        userId: string;
        title: string;
        sourceSnippet: string;
        sourceText: string | null;
        questionCount: number;
        questions?: Array<{ prompt: string; explanation: string }>;
      }
    >(),
    sessions: [] as Array<{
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
    }>,
    createdQuestions: [] as Array<{
      deckId: string;
      orderIndex: number;
      prompt: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }>,
  };

  const prismaMock = {
    studyDeck: {
      findMany: vi.fn(async ({ where }: { where: { userId: string } }) => {
        return Array.from(store.decks.values())
          .filter((d) => d.userId === where.userId)
          .map((d) => {
            const draft = store.sessions.find(
              (s) =>
                s.deckId === d.id &&
                s.userId === where.userId &&
                s.status === "in_progress"
            );
            return {
              id: d.id,
              title: d.title,
              createdAt: new Date("2026-11-28T10:00:00Z"),
              _count: { questions: d.questionCount, sessions: 1 },
              sessions: draft
                ? [{ id: draft.id, currentIndex: draft.currentIndex }]
                : [],
            };
          });
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const deck = store.decks.get(where.id);
        if (!deck) return null;
        return {
          ...deck,
          questions: deck.questions ?? [],
          _count: { questions: deck.questionCount },
        };
      }),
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
          const id = `deck_new_${store.decks.size + 1}`;
          const created = {
            id,
            userId: data.userId,
            title: data.title,
            sourceSnippet: data.sourceSnippet,
            sourceText: data.sourceText ?? null,
            questionCount: data.questions.create.length,
          };
          store.decks.set(id, created);
          for (const q of data.questions.create) {
            store.createdQuestions.push({ deckId: id, ...q });
          }
          return created;
        }
      ),
    },
    quizSession: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            userId: string;
            deckId: string;
            currentIndex: number;
            frustrationScore: number;
            peakFrustration: number;
            moodState: string;
            wrongCount: number;
            score: number;
            status: string;
          };
        }) => {
          const session = {
            id: `sess_${store.sessions.length + 1}`,
            ...data,
          };
          store.sessions.push(session);
          return session;
        }
      ),
    },
    $transaction: vi.fn(
      async (fn: (tx: typeof prismaMock) => Promise<unknown>) => fn(prismaMock)
    ),
  };

  return {
    mockGenerateQuizQuestions: vi.fn(),
    store,
    prismaMock,
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/ai", () => ({
  generateQuizQuestions: (...args: unknown[]) =>
    mockGenerateQuizQuestions(...args),
}));

import { GET as decksListGet } from "@/app/api/decks/route";
import { POST as retakePost } from "@/app/api/decks/[deckId]/retake/route";
import { POST as regeneratePost } from "@/app/api/decks/[deckId]/regenerate/route";

function makeTenQuestions() {
  return Array.from({ length: 10 }, (_, idx) => ({
    prompt: `Fresh Question ${idx + 1}`,
    options: ["A", "B", "C", "D"] as [string, string, string, string],
    correctIndex: 0,
    explanation: `A is right for Q${idx + 1}.`,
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

describe("saved deck retake and regenerate API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.decks.clear();
    store.sessions = [];
    store.createdQuestions = [];
    store.decks.set("deck_1", {
      id: "deck_1",
      userId: "user_1",
      title: "El Filibusterismo",
      sourceSnippet: "Simoun returns to Manila...",
      sourceText: "Simoun returns to Manila disguised as a wealthy jeweler.",
      questionCount: 10,
    });
    store.decks.set("deck_legacy", {
      id: "deck_legacy",
      userId: "user_1",
      title: "Older Biology Deck",
      sourceSnippet: "Old snippet",
      sourceText: null,
      questionCount: 2,
      questions: [
        {
          prompt: "Which organelle produces ATP?",
          explanation: "Mitochondria synthesize ATP during cellular respiration.",
        },
        {
          prompt: "Where are proteins assembled?",
          explanation: "Ribosomes translate mRNA into polypeptide chains.",
        },
      ],
    });
    store.decks.set("deck_empty", {
      id: "deck_empty",
      userId: "user_1",
      title: "Empty Deck",
      sourceSnippet: "",
      sourceText: null,
      questionCount: 0,
      questions: [],
    });
  });

  describe("GET /api/decks", () => {
    it("rejects unauthenticated requests with 401 and lists all decks with activeSession drafts for the signed-in user", async () => {
      const unauth = await decksListGet(
        new Request("http://localhost/api/decks")
      );
      expect(unauth.status).toBe(401);

      store.sessions.push({
        id: "sess_in_progress",
        userId: "user_1",
        deckId: "deck_1",
        currentIndex: 4,
        frustrationScore: 20,
        peakFrustration: 20,
        moodState: "annoyed",
        wrongCount: 1,
        score: 3,
        status: "in_progress",
      });

      const cookie = await authCookie("user_1");
      const res = await decksListGet(
        new Request("http://localhost/api/decks", { headers: { cookie } })
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.decks).toHaveLength(3);
      expect(data.decks[0]).toMatchObject({
        id: "deck_1",
        title: "El Filibusterismo",
        questionCount: 10,
        attemptCount: 1,
        activeSession: { id: "sess_in_progress", currentIndex: 4 },
      });
      expect(data.decks[1].activeSession).toBeNull();
    });
  });

  describe("POST /api/decks/[deckId]/retake", () => {
    it("rejects unauthenticated requests with 401 and cross-user requests with 404", async () => {
      const unauth = await retakePost(
        new Request("http://localhost/api/decks/deck_1/retake", {
          method: "POST",
        }),
        { params: Promise.resolve({ deckId: "deck_1" }) }
      );
      expect(unauth.status).toBe(401);

      const otherCookie = await authCookie("user_2");
      const forbidden = await retakePost(
        new Request("http://localhost/api/decks/deck_1/retake", {
          method: "POST",
          headers: { cookie: otherCookie },
        }),
        { params: Promise.resolve({ deckId: "deck_1" }) }
      );
      expect(forbidden.status).toBe(404);
    });

    it("creates a fresh QuizSession linked to the existing deck and returns sessionId immediately", async () => {
      const cookie = await authCookie("user_1");
      const res = await retakePost(
        new Request("http://localhost/api/decks/deck_1/retake", {
          method: "POST",
          headers: { cookie },
        }),
        { params: Promise.resolve({ deckId: "deck_1" }) }
      );

      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.sessionId).toBe("sess_1");
      expect(data.deckId).toBe("deck_1");
      expect(store.sessions).toHaveLength(1);
      expect(store.sessions[0]).toMatchObject({
        userId: "user_1",
        deckId: "deck_1",
        currentIndex: 0,
        frustrationScore: 0,
        peakFrustration: 0,
        moodState: "chill",
        score: 0,
        wrongCount: 0,
        status: "in_progress",
      });
    });
  });

  describe("POST /api/decks/[deckId]/regenerate", () => {
    it("rejects unauthenticated (401), cross-user (404), and decks with neither sourceText nor questions (400)", async () => {
      const unauth = await regeneratePost(
        new Request("http://localhost/api/decks/deck_1/regenerate", {
          method: "POST",
        }),
        { params: Promise.resolve({ deckId: "deck_1" }) }
      );
      expect(unauth.status).toBe(401);

      const otherCookie = await authCookie("user_2");
      const forbidden = await regeneratePost(
        new Request("http://localhost/api/decks/deck_1/regenerate", {
          method: "POST",
          headers: { cookie: otherCookie },
        }),
        { params: Promise.resolve({ deckId: "deck_1" }) }
      );
      expect(forbidden.status).toBe(404);

      const ownerCookie = await authCookie("user_1");
      const emptyRes = await regeneratePost(
        new Request("http://localhost/api/decks/deck_empty/regenerate", {
          method: "POST",
          headers: { cookie: ownerCookie },
        }),
        { params: Promise.resolve({ deckId: "deck_empty" }) }
      );
      expect(emptyRes.status).toBe(400);
      expect(mockGenerateQuizQuestions).not.toHaveBeenCalled();
    });

    it("falls back to existing deck title, question prompts, and explanations when sourceText is null", async () => {
      const ownerCookie = await authCookie("user_1");
      mockGenerateQuizQuestions.mockResolvedValueOnce(makeTenQuestions());

      const res = await regeneratePost(
        new Request("http://localhost/api/decks/deck_legacy/regenerate", {
          method: "POST",
          headers: { cookie: ownerCookie },
        }),
        { params: Promise.resolve({ deckId: "deck_legacy" }) }
      );

      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.sessionId).toBe("sess_1");
      expect(data.questionCount).toBe(10);
      expect(mockGenerateQuizQuestions).toHaveBeenCalledTimes(1);
      const callArg = mockGenerateQuizQuestions.mock.calls[0][0] as {
        topic: string;
        sourceText: string;
      };
      expect(callArg.topic).toBe("Older Biology Deck");
      expect(callArg.sourceText).toContain("Which organelle produces ATP?");
      expect(callArg.sourceText).toContain(
        "Mitochondria synthesize ATP during cellular respiration."
      );
      expect(callArg.sourceText).toContain("Where are proteins assembled?");
      expect(store.createdQuestions).toHaveLength(10);
    });

    it("generates 10 brand-new questions from saved sourceText and returns a fresh session", async () => {
      const ownerCookie = await authCookie("user_1");
      mockGenerateQuizQuestions.mockResolvedValueOnce(makeTenQuestions());

      const res = await regeneratePost(
        new Request("http://localhost/api/decks/deck_1/regenerate", {
          method: "POST",
          headers: { cookie: ownerCookie },
        }),
        { params: Promise.resolve({ deckId: "deck_1" }) }
      );

      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.sessionId).toBe("sess_1");
      expect(data.questionCount).toBe(10);
      expect(mockGenerateQuizQuestions).toHaveBeenCalledWith({
        topic: "El Filibusterismo",
        sourceText: "Simoun returns to Manila disguised as a wealthy jeweler.",
      });
      expect(store.createdQuestions).toHaveLength(10);
      const createdDeck = store.decks.get(data.deckId);
      expect(createdDeck?.sourceText).toBe(
        "Simoun returns to Manila disguised as a wealthy jeweler."
      );
    });
  });
});
