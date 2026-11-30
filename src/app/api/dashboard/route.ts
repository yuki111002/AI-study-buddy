import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import {
  QUIZ_QUESTION_COUNT,
  normalizeBuddyCharacter,
  normalizeBuddyLanguage,
  normalizeBuddyMode,
} from "@/lib/frustration";

export async function GET(request: Request) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [dbUser, decks, recentSessions, completedSessions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.userId },
      select: { buddyCharacter: true, buddyMode: true, buddyLanguage: true },
    }),
    prisma.studyDeck.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        _count: { select: { questions: true, sessions: true } },
        sessions: {
          where: { userId: user.userId, status: "in_progress" },
          orderBy: { startedAt: "desc" },
          take: 1,
          select: { id: true, currentIndex: true },
        },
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
    prisma.quizSession.findMany({
      where: { userId: user.userId, status: "completed" },
      select: { score: true, peakFrustration: true },
    }),
  ]);

  const quizzesCompleted = completedSessions.length;
  const averageScore =
    quizzesCompleted > 0
      ? Math.round(
          completedSessions.reduce(
            (sum, s) => sum + (s.score / QUIZ_QUESTION_COUNT) * 100,
            0
          ) / quizzesCompleted
        )
      : 0;
  const peakFrustrationSurvived =
    quizzesCompleted > 0
      ? Math.max(...completedSessions.map((s) => s.peakFrustration))
      : 0;

  return NextResponse.json({
    user: { id: user.userId, name: user.name, email: user.email },
    buddyCharacter: normalizeBuddyCharacter(dbUser?.buddyCharacter),
    buddyMode: normalizeBuddyMode(dbUser?.buddyMode),
    buddyLanguage: normalizeBuddyLanguage(dbUser?.buddyLanguage),
    stats: {
      quizzesCompleted,
      averageScore,
      peakFrustrationSurvived,
    },
    decks: decks.map((d) => {
      const draft = d.sessions?.[0];
      return {
        id: d.id,
        title: d.title,
        questionCount: d._count.questions,
        attemptCount: d._count.sessions,
        hasSourceText: Boolean(d.sourceText && d.sourceText.trim().length > 0),
        activeSession: draft
          ? { id: draft.id, currentIndex: draft.currentIndex }
          : null,
        createdAt: d.createdAt,
      };
    }),
    recentSessions: recentSessions.map((s) => ({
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
