import { NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const setPasswordSchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export async function POST(request: Request) {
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

  const parsed = setPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid password." },
      { status: 400 }
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.userId },
    select: { id: true, passwordHash: true },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  if (dbUser.passwordHash !== null) {
    return NextResponse.json(
      { error: "A local password is already set for this account." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const updated = await prisma.user.updateMany({
    where: { id: user.userId, passwordHash: null },
    data: { passwordHash },
  });

  if (updated.count !== 1) {
    return NextResponse.json(
      { error: "A local password is already set for this account." },
      { status: 409 }
    );
  }

  return NextResponse.json({ ok: true, hasPassword: true });
}
