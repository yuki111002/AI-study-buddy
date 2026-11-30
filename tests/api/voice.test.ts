import { Readable } from "stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

const {
  setMetadataMock,
  toStreamMock,
  closeMock,
  ctorCalls,
  getAllAudioBase64Mock,
} = vi.hoisted(() => ({
  setMetadataMock: vi.fn(),
  toStreamMock: vi.fn(),
  closeMock: vi.fn(),
  ctorCalls: [] as unknown[],
  getAllAudioBase64Mock: vi.fn(),
}));

vi.mock("msedge-tts", () => ({
  OUTPUT_FORMAT: {
    AUDIO_24KHZ_48KBITRATE_MONO_MP3: "audio-24khz-48kbitrate-mono-mp3",
  },
  MsEdgeTTS: class MockMsEdgeTTS {
    constructor(opts?: unknown) {
      ctorCalls.push(opts);
    }
    setMetadata(...args: unknown[]) {
      return setMetadataMock(...args);
    }
    toStream(...args: unknown[]) {
      return toStreamMock(...args);
    }
    close() {
      closeMock();
    }
  },
}));

vi.mock("google-tts-api", () => ({
  getAllAudioBase64: (...args: unknown[]) => getAllAudioBase64Mock(...args),
}));

import { POST as voicePost, runtime } from "@/app/api/voice/route";

async function authCookie() {
  const token = await signSessionToken({
    userId: "user_1",
    email: "student@example.com",
    name: "Alex",
  });
  return `${SESSION_COOKIE_NAME}=${token}`;
}

function makeAudioStream(bytes: number[]) {
  return {
    audioStream: Readable.from([Buffer.from(bytes)]),
    metadataStream: null,
  };
}

describe("POST /api/voice (Edge Neural TTS for en, Google TTS for tl)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ctorCalls.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exports nodejs runtime and rejects unauthenticated requests with 401", async () => {
    expect(runtime).toBe("nodejs");

    const res = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "Hello", character: "nanay" }),
      })
    );
    expect(res.status).toBe(401);
  });

  it("uses msedge-tts for English (en) voices across nanay, tatay, and pip with warm pitch offsets", async () => {
    const cookie = await authCookie();

    const cases = [
      {
        character: "nanay",
        expectedVoice: "en-PH-RosaNeural",
        expectedPitch: "-8%",
        expectedRate: "+0%",
      },
      {
        character: "tatay",
        expectedVoice: "en-PH-JamesNeural",
        expectedPitch: "-4%",
        expectedRate: "+0%",
      },
      {
        character: "pip",
        expectedVoice: "en-US-AnaNeural",
        expectedPitch: "+10%",
        expectedRate: "+28%",
      },
    ] as const;

    for (const c of cases) {
      setMetadataMock.mockResolvedValueOnce(undefined);
      toStreamMock.mockReturnValueOnce(makeAudioStream([73, 68, 51, 9]));

      const res = await voicePost(
        new Request("http://localhost/api/voice", {
          method: "POST",
          headers: { cookie, "Content-Type": "application/json" },
          body: JSON.stringify({
            text: `Hello & welcome, <friend>!`,
            character: c.character,
            language: "en",
            mood: "frustrated",
            rate: 1.16,
            pitch: 0.9,
          }),
        })
      );

      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("audio/mpeg");
      const buf = new Uint8Array(await res.arrayBuffer());
      expect(Array.from(buf)).toEqual([73, 68, 51, 9]);
      expect(setMetadataMock).toHaveBeenLastCalledWith(
        c.expectedVoice,
        "audio-24khz-48kbitrate-mono-mp3"
      );
      const lastCall = toStreamMock.mock.calls.at(-1);
      const lastStreamText = String(lastCall?.[0] ?? "");
      expect(lastStreamText).toContain("&amp;");
      expect(lastStreamText).toContain("&lt;friend&gt;");
      expect(lastCall?.[1]).toEqual(
        expect.objectContaining({ pitch: c.expectedPitch, rate: c.expectedRate })
      );
    }

    expect(getAllAudioBase64Mock).not.toHaveBeenCalled();
    expect(closeMock).toHaveBeenCalledTimes(3);
  });

  it("uses google-tts-api for Tagalog (tl), concatenating multi-chunk base64 audio in memory", async () => {
    const cookie = await authCookie();

    getAllAudioBase64Mock.mockResolvedValueOnce([
      { shortText: "Chunk 1", base64: Buffer.from([10, 20]).toString("base64") },
      { shortText: "Chunk 2", base64: Buffer.from([30, 40, 50]).toString("base64") },
    ]);

    const res = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Anak, hindi ka ba nag-aral?! Basahin mong mabuti ang iyong aralin!",
          character: "nanay",
          language: "tl",
          mood: "meltdown",
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/mpeg");
    const buf = new Uint8Array(await res.arrayBuffer());
    expect(Array.from(buf)).toEqual([10, 20, 30, 40, 50]);
    expect(getAllAudioBase64Mock).toHaveBeenCalledWith(
      "Anak, hindi ka ba nag-aral?! Basahin mong mabuti ang iyong aralin!",
      expect.objectContaining({ lang: "tl", slow: false })
    );
    expect(setMetadataMock).not.toHaveBeenCalled();
  });

  it("falls back from en-PH-JamesNeural to fil-PH-AngeloNeural for tatay in English when primary voice fails", async () => {
    const cookie = await authCookie();

    setMetadataMock
      .mockRejectedValueOnce(new Error("Voice unavailable"))
      .mockResolvedValueOnce(undefined);
    toStreamMock.mockReturnValueOnce(makeAudioStream([1, 2, 3]));

    const res = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Focus up!",
          character: "tatay",
          language: "en",
          mood: "meltdown",
          rate: 1.15,
          pitch: 0.86,
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(setMetadataMock).toHaveBeenNthCalledWith(
      1,
      "en-PH-JamesNeural",
      "audio-24khz-48kbitrate-mono-mp3"
    );
    expect(setMetadataMock).toHaveBeenNthCalledWith(
      2,
      "fil-PH-AngeloNeural",
      "audio-24khz-48kbitrate-mono-mp3"
    );
  });

  it("returns 503 with speechSynthesis fallback when Edge TTS (en) or Google TTS (tl) fails", async () => {
    const cookie = await authCookie();
    setMetadataMock.mockRejectedValueOnce(new Error("Edge TTS connection timed out"));

    const enFail = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Oops!",
          character: "nanay",
          language: "en",
          mood: "annoyed",
        }),
      })
    );
    expect(enFail.status).toBe(503);
    expect((await enFail.json()).fallback).toBe("speechSynthesis");
    expect(closeMock).toHaveBeenCalled();

    getAllAudioBase64Mock.mockRejectedValueOnce(new Error("Google TTS network error"));

    const tlFail = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Ayos lang iyan, anak!",
          character: "nanay",
          language: "tl",
          mood: "chill",
        }),
      })
    );
    expect(tlFail.status).toBe(503);
    expect((await tlFail.json()).fallback).toBe("speechSynthesis");
  });

  it("normalizes score fractions like 1/10 before Edge TTS (en) and Google TTS (tl) synthesis", async () => {
    const cookie = await authCookie();

    setMetadataMock.mockResolvedValueOnce(undefined);
    toStreamMock.mockReturnValueOnce(makeAudioStream([1, 2, 3]));

    const enRes = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Only 1/10?! Review your notes!",
          character: "pip",
          language: "en",
        }),
      })
    );
    expect(enRes.status).toBe(200);
    expect(String(toStreamMock.mock.calls.at(-1)?.[0] ?? "")).toBe(
      "Only 1 out of 10?! Review your notes!"
    );

    getAllAudioBase64Mock.mockResolvedValueOnce([
      { shortText: "Chunk 1", base64: Buffer.from([4, 5, 6]).toString("base64") },
    ]);

    const tlRes = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Anak, 1/10?!",
          character: "nanay",
          language: "tl",
        }),
      })
    );
    expect(tlRes.status).toBe(200);
    expect(getAllAudioBase64Mock).toHaveBeenLastCalledWith(
      "Anak, 1 sa 10?!",
      expect.objectContaining({ lang: "tl" })
    );
  });

  it("applies expressive mood-reactive rate and pitch for Pip on en-US-AnaNeural", async () => {
    const cookie = await authCookie();
    const moodCases = [
      { mood: "chill", rate: "+18%", pitch: "+6%" },
      { mood: "happy", rate: "+26%", pitch: "+12%" },
      { mood: "annoyed", rate: "+22%", pitch: "+2%" },
      { mood: "stressed", rate: "+22%", pitch: "+2%" },
      { mood: "frustrated", rate: "+28%", pitch: "+10%" },
      { mood: "meltdown", rate: "+28%", pitch: "+10%" },
    ] as const;

    for (const c of moodCases) {
      setMetadataMock.mockResolvedValueOnce(undefined);
      toStreamMock.mockReturnValueOnce(makeAudioStream([5, 6, 7]));

      const res = await voicePost(
        new Request("http://localhost/api/voice", {
          method: "POST",
          headers: { cookie, "Content-Type": "application/json" },
          body: JSON.stringify({
            text: "Let us go!",
            character: "pip",
            language: "en",
            mood: c.mood,
          }),
        })
      );

      expect(res.status).toBe(200);
      expect(setMetadataMock).toHaveBeenLastCalledWith(
        "en-US-AnaNeural",
        "audio-24khz-48kbitrate-mono-mp3"
      );
      expect(toStreamMock.mock.calls.at(-1)?.[1]).toEqual({
        rate: c.rate,
        pitch: c.pitch,
      });
    }
  });

  it("allows unauthenticated preview: true requests strictly when text is <= 180 chars and rejects longer or non-preview requests", async () => {
    setMetadataMock.mockResolvedValueOnce(undefined);
    toStreamMock.mockReturnValueOnce(makeAudioStream([9, 8, 7]));

    const allowedRes = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Boom! Nailed it — keep that streak going!",
          character: "pip",
          language: "en",
          mood: "happy",
          preview: true,
        }),
      })
    );
    expect(allowedRes.status).toBe(200);
    expect(setMetadataMock).toHaveBeenLastCalledWith(
      "en-US-AnaNeural",
      "audio-24khz-48kbitrate-mono-mp3"
    );

    const tooLongRes = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "A".repeat(181),
          character: "pip",
          language: "en",
          mood: "chill",
          preview: true,
        }),
      })
    );
    expect(tooLongRes.status).toBe(401);

    const noPreviewRes = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Short text without preview flag",
          character: "pip",
          language: "en",
        }),
      })
    );
    expect(noPreviewRes.status).toBe(401);
  });

  it("XML-escapes quotes, apostrophes, angle brackets, and ampersands and accepts full quiz explanations up to 1500 chars", async () => {
    const cookie = await authCookie();
    setMetadataMock.mockResolvedValueOnce(undefined);
    toStreamMock.mockReturnValueOnce(makeAudioStream([1, 2, 3, 4]));

    const longExplanation = `Pip said: "Don't mix O2 & CO2 when a < b > c!" ${"Mitochondria synthesize ATP efficiently. ".repeat(30)}`.slice(
      0,
      1250
    );

    const res = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: longExplanation,
          character: "pip",
          language: "en",
          mood: "frustrated",
          buddyMode: "extreme",
        }),
      })
    );

    expect(res.status).toBe(200);
    const sentSsmlText = String(toStreamMock.mock.calls.at(-1)?.[0] ?? "");
    expect(sentSsmlText).toContain("&quot;Don&apos;t mix O2 &amp; CO2 when a &lt; b &gt; c!&quot;");
    expect(sentSsmlText.length).toBeGreaterThan(1200);
  });
});
