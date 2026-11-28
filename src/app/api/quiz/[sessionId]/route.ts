import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { QUIZ_QUESTION_COUNT } from "@/lib/frustration";

export async function GET(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessionId } = await context.params;
  const session = await prisma.quizSession.findUnique({
    where: { id: sessionId },
    include: {
      deck: {
        include: {
          questions: { orderBy: { orderIndex: "asc" } },
        },
      },
    },
  });

  if (!session || session.userId !== user.userId) {
    return NextResponse.json({ error: "Quiz session not found." }, { status: 404 });
  }

  const nextQ =
    session.status === "completed"
      ? null
      : session.deck.questions[session.currentIndex] ?? null;

  return NextResponse.json({
    session: {
      id: session.id,
      deckId: session.deckId,
      currentIndex: session.currentIndex,
      frustrationScore: session.frustrationScore,
      peakFrustration: session.peakFrustration,
      moodState: session.moodState,
      wrongCount: session.wrongCount,
      score: session.score,
      status: session.status,
    },
    deckTitle: session.deck.title,
    totalQuestions: QUIZ_QUESTION_COUNT,
    currentQuestion: nextQ
      ? {
          id: nextQ.id,
          orderIndex: nextQ.orderIndex,
          prompt: nextQ.prompt,
          options: nextQ.options,
        }
      : null,
  });
}
