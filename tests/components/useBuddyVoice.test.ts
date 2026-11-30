// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { useBuddyVoice, unlockBuddyAudio } from "@/hooks/useBuddyVoice";

class FakeUtterance {
  text: string;
  lang = "";
  pitch = 1;
  rate = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

describe("useBuddyVoice hook", () => {
  const speakMock = vi.fn();
  const cancelMock = vi.fn();
  let fetchMock: MockInstance<typeof globalThis.fetch>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      writable: true,
      value: {
        speak: speakMock,
        cancel: cancelMock,
      },
    });
    fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ fallback: "speechSynthesis" }), {
        status: 503,
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sends character, mood, clamped rate, and pitch to /api/voice and falls back to Web Speech API on 503", async () => {
    let lastUtterance: FakeUtterance | null = null;
    speakMock.mockImplementation((u: FakeUtterance) => {
      lastUtterance = u;
      u.onstart?.();
    });

    const { result } = renderHook(() => useBuddyVoice());
    await act(async () => {
      await result.current.speak(
        "Anak, balikan mo ang iyong mga aralin!",
        80,
        "meltdown",
        "nanay",
        "tl"
      );
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body ?? "{}"));
    expect(body.text).toBe("Anak, balikan mo ang iyong mga aralin!");
    expect(body.character).toBe("nanay");
    expect(body.language).toBe("tl");
    expect(body.mood).toBe("meltdown");
    expect(body.rate).toBeGreaterThanOrEqual(1.1);
    expect(body.rate).toBeLessThanOrEqual(1.22);
    expect(body.pitch).toBeGreaterThanOrEqual(0.86);
    expect(body.pitch).toBeLessThanOrEqual(0.92);

    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(lastUtterance).not.toBeNull();
    expect(lastUtterance!.lang).toBe("fil-PH");
    expect(lastUtterance!.pitch).toBeGreaterThanOrEqual(0.86);
    expect(lastUtterance!.pitch).toBeLessThanOrEqual(0.92);
    expect(lastUtterance!.rate).toBeGreaterThanOrEqual(1.1);
    expect(lastUtterance!.rate).toBeLessThanOrEqual(1.22);
    expect(result.current.isSpeaking).toBe(true);

    act(() => {
      lastUtterance!.onend?.();
    });
    expect(result.current.isSpeaking).toBe(false);
  });

  it("plays server-side audio/mpeg when /api/voice succeeds without invoking speechSynthesis", async () => {
    const playMock = vi.fn().mockResolvedValue(undefined);
    const pauseMock = vi.fn();
    const createdAudios: FakeAudio[] = [];

    class FakeAudio {
      src: string;
      playbackRate = 1;
      preservesPitch = false;
      onplay: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(src: string) {
        this.src = src;
        createdAudios.push(this);
      }
      play = () => {
        this.onplay?.();
        return playMock();
      };
      pause = pauseMock;
    }

    vi.stubGlobal("Audio", FakeAudio);
    const createUrlMock = vi.fn().mockReturnValue("blob:mock-audio");
    const revokeUrlMock = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: createUrlMock,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: revokeUrlMock,
    });

    fetchMock.mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { "Content-Type": "audio/mpeg" },
      })
    );

    const { result } = renderHook(() => useBuddyVoice());
    await act(async () => {
      await result.current.speak("Tama ka, anak!", 20, "happy", "tatay");
    });

    const createdAudio = createdAudios[0];
    expect(playMock).toHaveBeenCalledTimes(1);
    expect(speakMock).not.toHaveBeenCalled();
    expect(createUrlMock).toHaveBeenCalledTimes(1);
    expect(createdAudio?.preservesPitch).toBe(true);
    expect(createdAudio?.playbackRate).toBeGreaterThanOrEqual(1.1);
    expect(createdAudio?.playbackRate).toBeLessThanOrEqual(1.22);
    expect(result.current.isSpeaking).toBe(true);

    act(() => {
      createdAudio?.onended?.();
    });
    expect(result.current.isSpeaking).toBe(false);
    expect(revokeUrlMock).toHaveBeenCalledWith("blob:mock-audio");
  });

  it("suppresses speech when muted and cancels speech when toggling mute on", async () => {
    const { result } = renderHook(() => useBuddyVoice());

    act(() => {
      result.current.toggleMute();
    });
    expect(result.current.muted).toBe(true);
    expect(cancelMock).toHaveBeenCalled();

    await act(async () => {
      await result.current.speak("Should not speak", 40, "stressed", "pip");
    });
    expect(speakMock).not.toHaveBeenCalled();
  });

  it("degrades safely when speechSynthesis is unavailable", async () => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      writable: true,
      value: undefined,
    });

    const { result } = renderHook(() => useBuddyVoice());
    expect(result.current.supported).toBe(false);

    await expect(
      act(async () => {
        await result.current.speak("Fallback text", 20, "annoyed", "pip");
      })
    ).resolves.not.toThrow();
  });

  it("does not speak after mute or stop is triggered while /api/voice fetch is in flight", async () => {
    let resolveFetch!: (value: Response) => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const { result } = renderHook(() => useBuddyVoice());
    let speakPromise!: Promise<void>;
    act(() => {
      speakPromise = result.current.speak("Stale line", 60, "frustrated", "nanay");
    });

    act(() => {
      result.current.toggleMute();
    });

    await act(async () => {
      resolveFetch(
        new Response(JSON.stringify({ fallback: "speechSynthesis" }), {
          status: 503,
        })
      );
      await speakPromise;
    });

    expect(speakMock).not.toHaveBeenCalled();
  });

  it("falls back cleanly to speechSynthesis when /api/voice fetch rejects", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));

    const { result } = renderHook(() => useBuddyVoice());
    await act(async () => {
      await result.current.speak("Offline fallback", 40, "stressed", "tatay");
    });

    expect(speakMock).toHaveBeenCalledTimes(1);
  });

  it("reuses the unlocked shared Audio element and sets autoplayBlocked + falls back to speechSynthesis on NotAllowedError", async () => {
    const instances: FakeBlockedAudio[] = [];
    const notAllowed = Object.assign(new Error("Autoplay blocked"), {
      name: "NotAllowedError",
    });

    class FakeBlockedAudio {
      src = "";
      playbackRate = 1;
      preservesPitch = false;
      currentTime = 0;
      muted = false;
      onplay: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(src?: string) {
        if (src) this.src = src;
        instances.push(this);
      }
      play = vi.fn(() => {
        if (this.src.startsWith("data:audio/wav")) {
          return Promise.resolve();
        }
        return Promise.reject(notAllowed);
      });
      pause = vi.fn();
    }

    vi.stubGlobal("Audio", FakeBlockedAudio);
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue("blob:closing-remarks"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });

    // Unlock inside a user click gesture (primes shared Audio + speechSynthesis)
    unlockBuddyAudio();
    expect(instances).toHaveLength(1);
    expect(speakMock).toHaveBeenCalledTimes(1);
    speakMock.mockClear();

    fetchMock.mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { "Content-Type": "audio/mpeg" },
      })
    );

    const { result } = renderHook(() => useBuddyVoice());
    await act(async () => {
      await result.current.speak("Closing remarks!", 60, "frustrated", "nanay", "tl");
    });

    // Reused the exact same unlocked Audio instance
    expect(instances).toHaveLength(1);
    expect(result.current.autoplayBlocked).toBe(true);
    expect(speakMock).toHaveBeenCalledTimes(1);
  });

  it("exposes unlockAudio, aborts stalled /api/voice fetches after 12s, and falls back immediately to speechSynthesis", async () => {
    vi.useFakeTimers();
    try {
      let capturedSignal: AbortSignal | undefined;
      fetchMock.mockImplementationOnce(
        (_input, init) =>
          new Promise<Response>((_resolve, reject) => {
            capturedSignal = init?.signal ?? undefined;
            capturedSignal?.addEventListener("abort", () => {
              reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
            });
          })
      );

      const { result } = renderHook(() => useBuddyVoice());
      expect(typeof result.current.unlockAudio).toBe("function");

      let speakPromise!: Promise<void>;
      act(() => {
        speakPromise = result.current.speak(
          "Quick fallback after slow server!",
          30,
          "annoyed",
          "nanay",
          "en",
          { buddyMode: "extreme" }
        );
      });

      const sentBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body ?? "{}"));
      expect(sentBody.buddyMode).toBe("extreme");
      expect(capturedSignal?.aborted).toBe(false);

      // Still waiting at 5s (no premature abort on slow Vercel synthesis)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(capturedSignal?.aborted).toBe(false);

      // Aborts and falls back at 12s
      await act(async () => {
        await vi.advanceTimersByTimeAsync(7000);
        await speakPromise;
      });

      expect(capturedSignal?.aborted).toBe(true);
      expect(speakMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not cancel active playback on parent re-renders and chunks long Web Speech fallback text", async () => {
    const utterances: FakeUtterance[] = [];
    speakMock.mockImplementation((u: FakeUtterance) => {
      utterances.push(u);
      u.onstart?.();
    });

    const longText =
      "Mitochondria generate most of the cell's supply of adenosine triphosphate through oxidative phosphorylation. " +
      "They also regulate metabolic signaling, calcium storage, and programmed cell death across eukaryotic organisms. " +
      "Review the inner membrane cristae carefully before your next biology exam!";

    const { result, rerender } = renderHook(() => useBuddyVoice());
    await act(async () => {
      await result.current.speak(longText, 50, "stressed", "pip", "en");
    });

    expect(utterances.length).toBeGreaterThan(1);
    expect(result.current.isSpeaking).toBe(true);

    const cancelCountBeforeRerender = cancelMock.mock.calls.length;
    rerender();
    expect(cancelMock.mock.calls.length).toBe(cancelCountBeforeRerender);
    expect(result.current.isSpeaking).toBe(true);

    // Complete all chunks -> isSpeaking becomes false only on the final chunk
    act(() => {
      utterances[0].onend?.();
    });
    expect(result.current.isSpeaking).toBe(true);

    act(() => {
      utterances[utterances.length - 1].onend?.();
    });
    expect(result.current.isSpeaking).toBe(false);
  });

  it("normalizes score fractions before sending to /api/voice and falling back to speechSynthesis", async () => {
    const utterances: FakeUtterance[] = [];
    speakMock.mockImplementation((u: FakeUtterance) => {
      utterances.push(u);
      u.onstart?.();
    });

    const { result } = renderHook(() => useBuddyVoice());
    await act(async () => {
      await result.current.speak("Only 1/10?! Study harder!", 90, "meltdown", "nanay", "en");
    });

    const enBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body ?? "{}"));
    expect(enBody.text).toBe("Only 1 out of 10?! Study harder!");
    expect(utterances[0]?.text).toBe("Only 1 out of 10?! Study harder!");

    await act(async () => {
      await result.current.speak("Anak, 1/10?! Mag-aral ka!", 90, "meltdown", "nanay", "tl");
    });

    const tlBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body ?? "{}"));
    expect(tlBody.text).toBe("Anak, 1 sa 10?! Mag-aral ka!");
    expect(utterances[1]?.text).toBe("Anak, 1 sa 10?! Mag-aral ka!");
  });

  it("forwards preview: true to /api/voice and keeps Pip server audio at 1x playbackRate so SSML prosody is not double-sped", async () => {
    const createdAudios: Array<{ playbackRate: number }> = [];
    class FakePipAudio {
      src = "";
      playbackRate = 1;
      preservesPitch = false;
      muted = false;
      onplay: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor() {
        createdAudios.push(this);
      }
      play = () => {
        this.onplay?.();
        return Promise.resolve();
      };
      pause = vi.fn();
    }

    vi.stubGlobal("Audio", FakePipAudio);
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue("blob:pip-preview"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });

    fetchMock.mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "Content-Type": "audio/mpeg" },
      })
    );

    const { result } = renderHook(() => useBuddyVoice());
    await act(async () => {
      await result.current.speak("Boom! Nailed it!", 10, "happy", "pip", "en", {
        preview: true,
      });
    });

    const sentBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body ?? "{}"));
    expect(sentBody.preview).toBe(true);
    expect(sentBody.character).toBe("pip");
    expect(sentBody.mood).toBe("happy");
    expect(createdAudios[0]?.playbackRate).toBe(1);
  });
});
