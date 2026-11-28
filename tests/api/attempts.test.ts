import { beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

const mockFindSessions = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    quizSession: {
      findMany: (...args: unknown[]) => mockFindSessions(...args),
    },
  },
}));

import { GET as attemptsGet } from "@/app/api/attempts/route";

describe("GET /api/attempts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await attemptsGet(new Request("http://localhost/api/attempts"));
    expect(res.status).toBe(401);
  });

  it("returns all quiz attempts for the signed-in user with topic, score, frustration, and status", async () => {
    const token = await signSessionToken({
      userId: "user_1",
      email: "alex@example.com",
      name: "Alex",
    });

    mockFindSessions.mockResolvedValueOnce([
      {
        id: "sess_2",
        deckId: "deck_1",
        score: 9,
        wrongCount: 1,
        currentIndex: 10,
        frustrationScore: 0,
        peakFrustration: 20,
        moodState: "chill",
        status: "completed",
        startedAt: new Date("2026-11-28T11:00:00Z"),
        completedAt: new Date("2026-11-28T11:05:00Z"),
        deck: { title: "Indolence of the Filipinos" },
      },
      {
        id: "sess_1",
        deckId: "deck_2",
        score: 3,
        wrongCount: 2,
        currentIndex: 5,
        frustrationScore: 40,
        peakFrustration: 40,
        moodState: "stressed",
        status: "in_progress",
        startedAt: new Date("2026-11-28T10:00:00Z"),
        completedAt: null,
        deck: { title: "Cell Biology" },
      },
    ]);

    const res = await attemptsGet(
      new Request("http://localhost/api/attempts", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.user.name).toBe("Alex");
    expect(data.attempts).toHaveLength(2);
    expect(data.attempts[0]).toMatchObject({
      id: "sess_2",
      deckTitle: "Indolence of the Filipinos",
      score: 9,
      peakFrustration: 20,
      status: "completed",
    });
    expect(data.attempts[1]).toMatchObject({
      id: "sess_1",
      deckTitle: "Cell Biology",
      status: "in_progress",
      currentIndex: 5,
    });
    expect(mockFindSessions).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user_1" },
        orderBy: { startedAt: "desc" },
      })
    );
  });
});
