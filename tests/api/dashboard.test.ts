import { beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

const mockFindUser = vi.fn();
const mockFindDecks = vi.fn();
const mockFindSessions = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: (...args: unknown[]) => mockFindUser(...args) },
    studyDeck: { findMany: (...args: unknown[]) => mockFindDecks(...args) },
    quizSession: { findMany: (...args: unknown[]) => mockFindSessions(...args) },
  },
}));

import { GET as dashboardGet } from "@/app/api/dashboard/route";

describe("GET /api/dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await dashboardGet(new Request("http://localhost/api/dashboard"));
    expect(res.status).toBe(401);
  });

  it("computes user stats, saved decks, and recent sessions", async () => {
    const token = await signSessionToken({
      userId: "user_1",
      email: "alex@example.com",
      name: "Alex",
    });

    mockFindUser.mockResolvedValueOnce({
      buddyCharacter: "nanay",
      buddyMode: "extreme",
      buddyLanguage: "tl",
    });
    mockFindDecks.mockResolvedValueOnce([
      {
        id: "deck_1",
        title: "Cell Biology",
        sourceText: "Mitochondria generate ATP.",
        createdAt: new Date("2026-11-28T10:00:00Z"),
        _count: { questions: 10, sessions: 2 },
        sessions: [{ id: "sess_draft_1", currentIndex: 3 }],
      },
      {
        id: "deck_legacy",
        title: "Legacy Deck",
        sourceText: null,
        createdAt: new Date("2026-11-27T10:00:00Z"),
        _count: { questions: 10, sessions: 1 },
        sessions: [],
      },
    ]);
    mockFindSessions
      .mockResolvedValueOnce([
        {
          id: "sess_1",
          deckId: "deck_1",
          score: 8,
          wrongCount: 2,
          frustrationScore: 20,
          peakFrustration: 40,
          moodState: "annoyed",
          status: "completed",
          currentIndex: 10,
          startedAt: new Date("2026-11-28T10:05:00Z"),
          completedAt: new Date("2026-11-28T10:15:00Z"),
          deck: { title: "Cell Biology" },
        },
        {
          id: "sess_2",
          deckId: "deck_1",
          score: 6,
          wrongCount: 4,
          frustrationScore: 60,
          peakFrustration: 80,
          moodState: "frustrated",
          status: "completed",
          currentIndex: 10,
          startedAt: new Date("2026-11-28T11:05:00Z"),
          completedAt: new Date("2026-11-28T11:15:00Z"),
          deck: { title: "Cell Biology" },
        },
      ])
      .mockResolvedValueOnce([
        { score: 8, peakFrustration: 40 },
        { score: 6, peakFrustration: 80 },
      ]);

    const res = await dashboardGet(
      new Request("http://localhost/api/dashboard", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.user.name).toBe("Alex");
    expect(data.buddyCharacter).toBe("nanay");
    expect(data.buddyMode).toBe("extreme");
    expect(data.buddyLanguage).toBe("tl");
    expect(data.stats).toEqual({
      quizzesCompleted: 2,
      averageScore: 70,
      peakFrustrationSurvived: 80,
    });
    expect(data.decks).toHaveLength(2);
    expect(data.decks[0].hasSourceText).toBe(true);
    expect(data.decks[1].hasSourceText).toBe(false);
    expect(data.decks[0].sourceText).toBeUndefined();
    expect(data.decks[0].activeSession).toEqual({
      id: "sess_draft_1",
      currentIndex: 3,
    });
    expect(data.decks[1].activeSession).toBeNull();
    expect(data.recentSessions).toHaveLength(2);
    // Verify completed stats are queried without the recentSessions take: 20 cap
    expect(mockFindSessions).toHaveBeenCalledTimes(2);
    expect(mockFindSessions.mock.calls[1][0]).toMatchObject({
      where: { userId: "user_1", status: "completed" },
    });
    expect(mockFindSessions.mock.calls[1][0]).not.toHaveProperty("take");
  });

  it("returns zeroed stats for a new user with no completed quizzes", async () => {
    const token = await signSessionToken({
      userId: "user_new",
      email: "new@example.com",
      name: "Newbie",
    });
    mockFindUser.mockResolvedValueOnce(null);
    mockFindDecks.mockResolvedValueOnce([]);
    mockFindSessions.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    const res = await dashboardGet(
      new Request("http://localhost/api/dashboard", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.buddyCharacter).toBe("pip");
    expect(data.buddyMode).toBe("patient");
    expect(data.buddyLanguage).toBe("en");
    expect(data.stats).toEqual({
      quizzesCompleted: 0,
      averageScore: 0,
      peakFrustrationSurvived: 0,
    });
  });
});
