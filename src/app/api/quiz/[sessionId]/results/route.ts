import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import {
  QUIZ_QUESTION_COUNT,
  getClosingReaction,
  normalizeBuddyCharacter,
  normalizeBuddyLanguage,
  normalizeBuddyMode,
} from "@/lib/frustration";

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
      user: {
        select: { buddyCharacter: true, buddyMode: true, buddyLanguage: true },
      },
      deck: true,
      attempts: {
        include: { question: true },
      },
    },
  });

  if (!session || session.userId !== user.userId) {
    return NextResponse.json({ error: "Quiz session not found." }, { status: 404 });
  }

  const buddyCharacter = normalizeBuddyCharacter(session.user?.buddyCharacter);
  const buddyMode = normalizeBuddyMode(session.user?.buddyMode);
  const buddyLanguage = normalizeBuddyLanguage(session.user?.buddyLanguage);

  const computedClosing = getClosingReaction(
    session.score,
    QUIZ_QUESTION_COUNT,
    session.peakFrustration,
    buddyCharacter,
    buddyMode,
    buddyLanguage
  );

  const orderedAttempts = [...session.attempts]
    .sort((a, b) => a.question.orderIndex - b.question.orderIndex)
    .map((a) => ({
      id: a.id,
      questionId: a.questionId,
      orderIndex: a.question.orderIndex,
      prompt: a.question.prompt,
      options: a.question.options,
      selectedIndex: a.selectedIndex,
      correctIndex: a.question.correctIndex,
      isCorrect: a.isCorrect,
      frustrationAfter: a.frustrationAfter,
      moodAfter: a.moodAfter,
      buddyLine: a.buddyLine,
      explanation: a.explanation,
    }));

  return NextResponse.json({
    sessionId: session.id,
    deckId: session.deckId,
    deckTitle: session.deck.title,
    status: session.status,
    score: session.score,
    wrongCount: session.wrongCount,
    totalQuestions: QUIZ_QUESTION_COUNT,
    frustrationScore: session.frustrationScore,
    peakFrustration: session.peakFrustration,
    moodState: session.moodState,
    buddyCharacter,
    buddyMode,
    buddyLanguage,
    closingReaction: {
      mood: computedClosing.mood,
      line: session.closingReaction || computedClosing.line,
    },
    attempts: orderedAttempts,
  });
}
