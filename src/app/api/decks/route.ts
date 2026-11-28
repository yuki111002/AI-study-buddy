import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const decks = await prisma.studyDeck.findMany({
    where: { userId: user.userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      createdAt: true,
      _count: { select: { questions: true, sessions: true } },
    },
  });

  return NextResponse.json({
    user: { id: user.userId, name: user.name, email: user.email },
    decks: decks.map((d) => ({
      id: d.id,
      title: d.title,
      questionCount: d._count.questions,
      attemptCount: d._count.sessions,
      createdAt: d.createdAt,
    })),
  });
}
