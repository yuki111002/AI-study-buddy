import { NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import {
  QUIZ_QUESTION_COUNT,
  calculateNextFrustration,
  getClosingReaction,
  mapMoodState,
  normalizeBuddyCharacter,
  normalizeBuddyLanguage,
  normalizeBuddyMode,
  type BuddyVisualMood,
} from "@/lib/frustration";
import { generateBuddyReaction } from "@/lib/ai";

const answerSchema = z.object({
  questionId: z.string().min(1),
  selectedIndex: z.number().int().min(0).max(3),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = answerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please select a valid answer option." },
      { status: 400 }
    );
  }

  const { sessionId } = await context.params;
  const session = await prisma.quizSession.findUnique({
    where: { id: sessionId },
    include: {
      user: {
        select: { buddyCharacter: true, buddyMode: true, buddyLanguage: true },
      },
      deck: {
        include: {
          questions: { orderBy: { orderIndex: "asc" } },
        },
      },
      attempts: true,
    },
  });

  if (!session || session.userId !== user.userId) {
    return NextResponse.json({ error: "Quiz session not found." }, { status: 404 });
  }

  if (session.status === "completed") {
    return NextResponse.json(
      { error: "This quiz session is already completed." },
      { status: 409 }
    );
  }

  if (session.attempts.some((a) => a.questionId === parsed.data.questionId)) {
    return NextResponse.json(
      { error: "This question has already been answered." },
      { status: 409 }
    );
  }

  const currentQuestion = session.deck.questions[session.currentIndex];
  if (!currentQuestion || currentQuestion.id !== parsed.data.questionId) {
    return NextResponse.json(
      { error: "Submitted question does not match the current quiz step." },
      { status: 400 }
    );
  }

  const buddyCharacter = normalizeBuddyCharacter(session.user?.buddyCharacter);
  const buddyMode = normalizeBuddyMode(session.user?.buddyMode);
  const buddyLanguage = normalizeBuddyLanguage(session.user?.buddyLanguage);
  const isCorrect = parsed.data.selectedIndex === currentQuestion.correctIndex;
  const frustrationScore = calculateNextFrustration(
    session.frustrationScore,
    isCorrect,
    buddyMode
  );
  const peakFrustration = Math.max(session.peakFrustration, frustrationScore);
  const moodState = mapMoodState(frustrationScore);
  const visualMood: BuddyVisualMood = isCorrect ? "happy" : moodState;
  const score = session.score + (isCorrect ? 1 : 0);
  const wrongCount = session.wrongCount + (isCorrect ? 0 : 1);
  const nextIndex = session.currentIndex + 1;
  const isCompleted = nextIndex >= QUIZ_QUESTION_COUNT;

  const reaction = await generateBuddyReaction({
    questionText: currentQuestion.prompt,
    selectedOption:
      currentQuestion.options[parsed.data.selectedIndex] ?? "Unknown",
    correctOption:
      currentQuestion.options[currentQuestion.correctIndex] ?? "Unknown",
    isCorrect,
    moodState,
    frustrationScore,
    baseExplanation: currentQuestion.explanation,
    attemptIndex: session.currentIndex,
    recentBuddyLines: session.attempts.slice(-3).map((a) => a.buddyLine),
    buddyCharacter,
    buddyMode,
    buddyLanguage,
  });

  const closing = isCompleted
    ? getClosingReaction(
        score,
        QUIZ_QUESTION_COUNT,
        peakFrustration,
        buddyCharacter,
        buddyMode,
        buddyLanguage
      )
    : null;

  const CONFLICT_SENTINEL = "QUIZ_ANSWER_CONFLICT";

  try {
    await prisma.$transaction(async (tx) => {
      await tx.questionAttempt.create({
        data: {
          sessionId: session.id,
          questionId: currentQuestion.id,
          selectedIndex: parsed.data.selectedIndex,
          isCorrect,
          frustrationAfter: frustrationScore,
          moodAfter: moodState,
          buddyLine: reaction.buddyLine,
          explanation: reaction.explanation,
        },
      });

      const updated = await tx.quizSession.updateMany({
        where: {
          id: session.id,
          status: "in_progress",
          currentIndex: session.currentIndex,
        },
        data: {
          currentIndex: nextIndex,
          frustrationScore,
          peakFrustration,
          moodState,
          score,
          wrongCount,
          status: isCompleted ? "completed" : "in_progress",
          closingReaction: closing ? closing.line : null,
          completedAt: isCompleted ? new Date() : null,
        },
      });

      if (updated.count !== 1) {
        throw new Error(CONFLICT_SENTINEL);
      }
    });
  } catch (err) {
    const isUniqueConflict =
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "P2002";
    const isStateConflict =
      err instanceof Error && err.message === CONFLICT_SENTINEL;

    if (isUniqueConflict || isStateConflict) {
      return NextResponse.json(
        { error: "This question has already been answered." },
        { status: 409 }
      );
    }
    throw err;
  }

  const upcoming = isCompleted
    ? null
    : session.deck.questions[nextIndex] ?? null;

  return NextResponse.json({
    isCorrect,
    correctIndex: currentQuestion.correctIndex,
    explanation: reaction.explanation,
    buddyLine: reaction.buddyLine,
    buddyCharacter,
    buddyMode,
    buddyLanguage,
    frustrationScore,
    peakFrustration,
    moodState,
    visualMood,
    score,
    wrongCount,
    currentIndex: nextIndex,
    isCompleted,
    nextQuestion: upcoming
      ? {
          id: upcoming.id,
          orderIndex: upcoming.orderIndex,
          prompt: upcoming.prompt,
          options: upcoming.options,
        }
      : null,
  });
}
