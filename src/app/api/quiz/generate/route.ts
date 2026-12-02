import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import {
  MAX_UPLOAD_BYTES,
  extractStudyText,
  type UploadedNoteFile,
} from "@/lib/note-parser";
import { generateQuizQuestions } from "@/lib/ai";
import { QUIZ_QUESTION_COUNT } from "@/lib/frustration";
import { sanitizePlainText } from "@/lib/sanitize";

export async function POST(request: Request) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let topic = "";
  let notes = "";
  let file: UploadedNoteFile | undefined;

  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      topic = String(formData.get("topic") ?? "").trim();
      notes = String(formData.get("notes") ?? "");
      const uploaded = formData.get("file");
      if (uploaded && typeof uploaded === "object" && "arrayBuffer" in uploaded) {
        const webFile = uploaded as File;
        if (webFile.size > MAX_UPLOAD_BYTES) {
          return NextResponse.json(
            { error: "Uploaded file exceeds the 4 MB size limit." },
            { status: 400 }
          );
        }
        if (webFile.size > 0) {
          file = {
            name: webFile.name || "notes.txt",
            bytes: new Uint8Array(await webFile.arrayBuffer()),
            type: webFile.type,
          };
        }
      }
    } else {
      const body = (await request.json()) as { topic?: string; notes?: string };
      topic = String(body.topic ?? "").trim();
      notes = String(body.notes ?? "");
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  let sourceText: string;
  try {
    sourceText = await extractStudyText({ notes, file });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid study material." },
      { status: 400 }
    );
  }

  const sanitizedTopic = sanitizePlainText(topic, 120);
  const sanitizedFileName = file
    ? sanitizePlainText(file.name.replace(/\.(txt|pdf)$/i, ""), 120)
    : "";
  const finalTopic = topic
    ? sanitizedTopic
    : sanitizedFileName || "Study Quiz";

  if (finalTopic.length < 2) {
    return NextResponse.json(
      { error: "Please provide a topic title (at least 2 characters)." },
      { status: 400 }
    );
  }

  let generated;
  try {
    generated = await generateQuizQuestions({
      topic: finalTopic,
      sourceText,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate quiz questions from AI.",
      },
      { status: 502 }
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    const deck = await tx.studyDeck.create({
      data: {
        userId: user.userId,
        title: finalTopic,
        sourceSnippet: sourceText.slice(0, 300),
        sourceText,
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

    return { deckId: deck.id, sessionId: session.id };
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
