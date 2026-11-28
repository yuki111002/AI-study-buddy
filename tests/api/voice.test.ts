import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";
import { POST as voicePost } from "@/app/api/voice/route";

describe("POST /api/voice", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.ELEVENLABS_API_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "Hello", frustrationScore: 20 }),
      })
    );
    expect(res.status).toBe(401);
  });

  it("signals browser Web Speech API fallback when ELEVENLABS_API_KEY is unset", async () => {
    const token = await signSessionToken({
      userId: "user_1",
      email: "a@b.com",
      name: "A",
    });
    const res = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: "Oops!", frustrationScore: 40 }),
      })
    );
    expect(res.status).toBe(501);
    const data = await res.json();
    expect(data.fallback).toBe("speechSynthesis");
  });

  it("streams audio/mpeg when ELEVENLABS_API_KEY is configured", async () => {
    process.env.ELEVENLABS_API_KEY = "test-eleven-key";
    const token = await signSessionToken({
      userId: "user_1",
      email: "a@b.com",
      name: "A",
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { "Content-Type": "audio/mpeg" },
      })
    );

    const res = await voicePost(
      new Request("http://localhost/api/voice", {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: "Come on!", frustrationScore: 80 }),
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/mpeg");
  });
});
