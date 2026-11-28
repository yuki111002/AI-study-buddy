import { NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser } from "@/lib/session";

const voiceSchema = z.object({
  text: z.string().trim().min(1).max(400),
  frustrationScore: z.number().min(0).max(100).default(0),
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

  const parsed = voiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Text is required for speech synthesis." },
      { status: 400 }
    );
  }

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { fallback: "speechSynthesis", reason: "ELEVENLABS_API_KEY not configured" },
      { status: 501 }
    );
  }

  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || "EXAVITQu4vr4xnSDxMaL";
  const stability = Math.max(0.2, 0.75 - (parsed.data.frustrationScore / 100) * 0.45);

  try {
    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: parsed.data.text,
          model_id: "eleven_turbo_v2_5",
          voice_settings: {
            stability,
            similarity_boost: 0.75,
          },
        }),
      }
    );

    if (!upstream.ok) {
      return NextResponse.json(
        { fallback: "speechSynthesis", reason: `Upstream status ${upstream.status}` },
        { status: 502 }
      );
    }

    const audioBytes = await upstream.arrayBuffer();
    return new NextResponse(audioBytes, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { fallback: "speechSynthesis", reason: "Upstream voice request failed" },
      { status: 502 }
    );
  }
}
