import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { QUIZ_QUESTION_COUNT } from "@/lib/frustration";

export async function GET(request: Request) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [decks, sessions] = await Promise.all([
    prisma.studyDeck.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        _count: { select: { questions: true, sessions: true } },
      },
    }),
    prisma.quizSession.findMany({
      where: { userId: user.userId },
      orderBy: { startedAt: "desc" },
      take: 20,
      include: {
        deck: { select: { title: true } },
      },
    }),
  ]);

  const completed = sessions.filter((s) => s.status === "completed");
  const quizzesCompleted = completed.length;
  const averageScore =
    quizzesCompleted > 0
      ? Math.round(
          completed.reduce(
            (sum, s) => sum + (s.score / QUIZ_QUESTION_COUNT) * 100,
            0
          ) / quizzesCompleted
        )
      : 0;
  const peakFrustrationSurvived =
    quizzesCompleted > 0
      ? Math.max(...completed.map((s) => s.peakFrustration))
      : 0;

  return NextResponse.json({
    user: { id: user.userId, name: user.name, email: user.email },
    stats: {
      quizzesCompleted,
      averageScore,
      peakFrustrationSurvived,
    },
    decks: decks.map((d) => ({
      id: d.id,
      title: d.title,
      questionCount: d._count.questions,
      attemptCount: d._count.sessions,
      createdAt: d.createdAt,
    })),
    recentSessions: sessions.map((s) => ({
      id: s.id,
      deckId: s.deckId,
      deckTitle: s.deck.title,
      score: s.score,
      wrongCount: s.wrongCount,
      currentIndex: s.currentIndex,
      frustrationScore: s.frustrationScore,
      peakFrustration: s.peakFrustration,
      moodState: s.moodState,
      status: s.status,
      startedAt: s.startedAt,
      completedAt: s.completedAt,
    })),
  });
}
