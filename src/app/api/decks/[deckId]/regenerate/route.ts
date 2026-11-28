import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { generateQuizQuestions } from "@/lib/ai";
import { QUIZ_QUESTION_COUNT } from "@/lib/frustration";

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
      title: true,
      sourceText: true,
      questions: {
        orderBy: { orderIndex: "asc" },
        select: { prompt: true, explanation: true },
      },
    },
  });

  if (!deck || deck.userId !== user.userId) {
    return NextResponse.json({ error: "Study deck not found." }, { status: 404 });
  }

  const savedNotes = deck.sourceText?.trim();
  const fallbackContext =
    !savedNotes && deck.questions.length > 0
      ? [
          `Topic: ${deck.title}`,
          "Generate 10 brand-new multiple-choice questions covering the same concepts below using fresh wording and angles (do not copy the original prompts):",
          ...deck.questions.map(
            (q, idx) =>
              `${idx + 1}. Prompt: ${q.prompt}\nKey fact: ${q.explanation}`
          ),
        ].join("\n\n")
      : "";

  const studyContext = savedNotes || fallbackContext;
  if (!studyContext) {
    return NextResponse.json(
      {
        error:
          "This study deck has no saved notes or existing questions to generate from.",
      },
      { status: 400 }
    );
  }

  let generated;
  try {
    generated = await generateQuizQuestions({
      topic: deck.title,
      sourceText: studyContext,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate fresh quiz questions from AI.",
      },
      { status: 502 }
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    const newDeck = await tx.studyDeck.create({
      data: {
        userId: user.userId,
        title: deck.title,
        sourceSnippet: studyContext.slice(0, 300),
        sourceText: studyContext,
        questions: {
          create: generated.slice(0, QUIZ_QUESTION_COUNT).map((q, index) => ({
            orderIndex: index,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
          })),
        },
      },
    });

    const session = await tx.quizSession.create({
      data: {
        userId: user.userId,
        deckId: newDeck.id,
        currentIndex: 0,
        frustrationScore: 0,
        peakFrustration: 0,
        moodState: "chill",
        wrongCount: 0,
        score: 0,
        status: "in_progress",
      },
    });

    return { deckId: newDeck.id, sessionId: session.id };
  });

  return NextResponse.json(
    {
      sessionId: created.sessionId,
      deckId: created.deckId,
      questionCount: QUIZ_QUESTION_COUNT,
    },
    { status: 201 }
  );
}
