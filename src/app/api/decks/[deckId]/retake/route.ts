import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  context: { params: Promise<{ deckId: string }> }
) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { deckId } = await context.params;
  const deck = await prisma.studyDeck.findUnique({
    where: { id: deckId },
    select: {
      id: true,
      userId: true,
      _count: { select: { questions: true } },
    },
  });

  if (!deck || deck.userId !== user.userId) {
    return NextResponse.json({ error: "Study deck not found." }, { status: 404 });
  }

  if (deck._count.questions === 0) {
    return NextResponse.json(
      { error: "This study deck has no questions to retake." },
      { status: 400 }
    );
  }

  // currentIndex is 0-indexed to match Question.orderIndex (0..9)
  const session = await prisma.quizSession.create({
    data: {
      userId: user.userId,
      deckId: deck.id,
      currentIndex: 0,
      frustrationScore: 0,
      peakFrustration: 0,
      moodState: "chill",
      wrongCount: 0,
      score: 0,
      status: "in_progress",
    },
  });

  return NextResponse.json(
    {
      sessionId: session.id,
      deckId: deck.id,
    },
    { status: 201 }
  );
}
