import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sessions = await prisma.quizSession.findMany({
    where: { userId: user.userId },
    orderBy: { startedAt: "desc" },
    include: {
      deck: { select: { title: true } },
    },
  });

  return NextResponse.json({
    user: { id: user.userId, name: user.name, email: user.email },
    attempts: sessions.map((s) => ({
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
