import { NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import {
  BUDDY_CHARACTERS,
  BUDDY_LANGUAGES,
  BUDDY_MODES,
  normalizeBuddyCharacter,
  normalizeBuddyLanguage,
  normalizeBuddyMode,
} from "@/lib/frustration";

const updateSettingsSchema = z
  .object({
    buddyCharacter: z.enum(BUDDY_CHARACTERS).optional(),
    buddyMode: z.enum(BUDDY_MODES).optional(),
    buddyLanguage: z.enum(BUDDY_LANGUAGES).optional(),
  })
  .refine(
    (data) =>
      data.buddyCharacter !== undefined ||
      data.buddyMode !== undefined ||
      data.buddyLanguage !== undefined,
    { message: "Provide at least one setting to update." }
  );

function formatSettings(user: {
  name: string;
  email: string;
  passwordHash: string | null;
  buddyCharacter: string;
  buddyMode: string;
  buddyLanguage: string;
}) {
  return {
    name: user.name,
    email: user.email,
    hasPassword: Boolean(user.passwordHash),
    buddyCharacter: normalizeBuddyCharacter(user.buddyCharacter),
    buddyMode: normalizeBuddyMode(user.buddyMode),
    buddyLanguage: normalizeBuddyLanguage(user.buddyLanguage),
  };
}

export async function GET(request: Request) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.userId },
    select: {
      name: true,
      email: true,
      passwordHash: true,
      buddyCharacter: true,
      buddyMode: true,
      buddyLanguage: true,
    },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json(formatSettings(dbUser));
}

export async function PATCH(request: Request) {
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

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings update." },
      { status: 400 }
    );
  }

  const data: {
    buddyCharacter?: string;
    buddyMode?: string;
    buddyLanguage?: string;
  } = {};
  if (parsed.data.buddyCharacter !== undefined) {
    data.buddyCharacter = parsed.data.buddyCharacter;
  }
  if (parsed.data.buddyMode !== undefined) {
    data.buddyMode = parsed.data.buddyMode;
  }
  if (parsed.data.buddyLanguage !== undefined) {
    data.buddyLanguage = parsed.data.buddyLanguage;
  }

  const updated = await prisma.user.update({
    where: { id: user.userId },
    data,
    select: {
      name: true,
      email: true,
      passwordHash: true,
      buddyCharacter: true,
      buddyMode: true,
      buddyLanguage: true,
    },
  });

  return NextResponse.json(formatSettings(updated));
}
