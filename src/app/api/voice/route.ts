import { NextResponse } from "next/server";
import { getAllAudioBase64 } from "google-tts-api";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { z } from "zod";
import { getRequestUser } from "@/lib/session";
import {
  BUDDY_CHARACTERS,
  BUDDY_LANGUAGES,
  BUDDY_MODES,
  formatSpeechText,
  getEdgeVoiceProsody,
  type BuddyCharacter,
} from "@/lib/frustration";

export const runtime = "nodejs";

const ENGLISH_VOICE_CANDIDATES: Record<BuddyCharacter, readonly string[]> = {
  nanay: ["en-PH-RosaNeural"],
  tatay: ["en-PH-JamesNeural", "fil-PH-AngeloNeural"],
  pip: ["en-US-AnaNeural"],
};

const EDGE_CONNECT_TIMEOUT_MS = 5000;
const EDGE_SYNTH_TIMEOUT_MS = 10000;
const GOOGLE_TTS_TIMEOUT_MS = 10000;
const PREVIEW_MAX_TEXT_LENGTH = 180;

const voiceSchema = z.object({
  text: z.string().trim().min(1).max(1500),
  character: z.enum(BUDDY_CHARACTERS).default("pip"),
  language: z.enum(BUDDY_LANGUAGES).default("en"),
  buddyMode: z.enum(BUDDY_MODES).optional(),
  mood: z
    .enum([
      "chill",
      "annoyed",
      "stressed",
      "frustrated",
      "meltdown",
      "happy",
      "hyped",
    ])
    .optional(),
  rate: z.number().min(0.5).max(2.0).optional(),
  pitch: z.number().min(0.5).max(2.0).optional(),
  frustrationScore: z.number().min(0).max(100).optional(),
  preview: z.boolean().optional(),
});

function escapeSsmlText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function synthesizeWithEdgeVoice(
  voiceName: string,
  escapedText: string,
  prosody: { rate: string; pitch: string }
): Promise<Buffer> {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: EDGE_CONNECT_TIMEOUT_MS,
    synthesisTimeoutMs: EDGE_SYNTH_TIMEOUT_MS,
  });

  try {
    await tts.setMetadata(
      voiceName,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );
    const { audioStream } = tts.toStream(escapedText, prosody);

    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    const audio = Buffer.concat(chunks);
    if (audio.length === 0) {
      throw new Error(`Empty audio stream from ${voiceName}`);
    }
    return audio;
  } finally {
    tts.close();
  }
}

async function synthesizeTagalogWithGoogle(text: string): Promise<Buffer> {
  const parts = await getAllAudioBase64(text, {
    lang: "tl",
    slow: false,
    timeout: GOOGLE_TTS_TIMEOUT_MS,
  });
  const buffers = parts
    .map((part) => Buffer.from(part.base64, "base64"))
    .filter((buf) => buf.length > 0);
  const audio = Buffer.concat(buffers);
  if (audio.length === 0) {
    throw new Error("Empty audio returned from Google TTS");
  }
  return audio;
}

export async function POST(request: Request) {
  const user = await getRequestUser(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = voiceSchema.safeParse(body);
  if (!user) {
    const isAllowedPreview =
      parsed.success &&
      parsed.data.preview === true &&
      parsed.data.text.length <= PREVIEW_MAX_TEXT_LENGTH;
    if (!isAllowedPreview) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Text is required for speech synthesis." },
      { status: 400 }
    );
  }

  const { text, character, language, mood } = parsed.data;
  const spokenText = formatSpeechText(text, language);

  if (language === "tl") {
    try {
      const audio = await synthesizeTagalogWithGoogle(spokenText);
      return new NextResponse(new Uint8Array(audio), {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "no-store",
        },
      });
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : "Google TTS synthesis failed";
      console.error("[/api/voice] Google TTS failed:", {
        character,
        language,
        reason,
      });
      return NextResponse.json(
        { fallback: "speechSynthesis", reason },
        { status: 503 }
      );
    }
  }

  const escapedText = escapeSsmlText(spokenText);
  const prosody = getEdgeVoiceProsody(character, mood);

  let lastReason = "Edge TTS synthesis failed";
  for (const voiceName of ENGLISH_VOICE_CANDIDATES[character]) {
    try {
      const audio = await synthesizeWithEdgeVoice(
        voiceName,
        escapedText,
        prosody
      );
      return new NextResponse(new Uint8Array(audio), {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "no-store",
        },
      });
    } catch (err) {
      lastReason =
        err instanceof Error ? err.message : "Edge TTS synthesis failed";
      console.error("[/api/voice] Edge TTS failed:", {
        voiceName,
        character,
        mood,
        reason: lastReason,
      });
    }
  }

  return NextResponse.json(
    { fallback: "speechSynthesis", reason: lastReason },
    { status: 503 }
  );
}
