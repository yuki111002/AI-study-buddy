// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBuddyVoice } from "@/hooks/useBuddyVoice";

class FakeUtterance {
  text: string;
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
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ fallback: "speechSynthesis" }), {
        status: 501,
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("falls back to Web Speech API with dynamic pitch/rate and tracks isSpeaking", async () => {
    let lastUtterance: FakeUtterance | null = null;
    speakMock.mockImplementation((u: FakeUtterance) => {
      lastUtterance = u;
      u.onstart?.();
    });

    const { result } = renderHook(() => useBuddyVoice());
    await act(async () => {
      await result.current.speak("Come on, read the notes!", 80, "meltdown");
    });

    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(lastUtterance).not.toBeNull();
    expect(lastUtterance!.pitch).toBeGreaterThan(1.2);
    expect(lastUtterance!.rate).toBeGreaterThanOrEqual(0.9);
    expect(lastUtterance!.rate).toBeLessThanOrEqual(1.02);
    expect(result.current.isSpeaking).toBe(true);

    act(() => {
      lastUtterance!.onend?.();
    });
    expect(result.current.isSpeaking).toBe(false);
  });

  it("suppresses speech when muted and cancels speech when toggling mute on", async () => {
    const { result } = renderHook(() => useBuddyVoice());

    act(() => {
      result.current.toggleMute();
    });
    expect(result.current.muted).toBe(true);
    expect(cancelMock).toHaveBeenCalled();

    await act(async () => {
      await result.current.speak("Should not speak", 40, "stressed");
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
        await result.current.speak("Fallback text", 20, "annoyed");
      })
    ).resolves.not.toThrow();
  });

  it("does not speak after mute or stop is triggered while /api/voice fetch is in flight", async () => {
    let resolveFetch!: (value: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const { result } = renderHook(() => useBuddyVoice());
    let speakPromise!: Promise<void>;
    act(() => {
      speakPromise = result.current.speak("Stale line", 60, "frustrated");
    });

    // User toggles mute while fetch is still pending
    act(() => {
      result.current.toggleMute();
    });

    await act(async () => {
      resolveFetch(
        new Response(JSON.stringify({ fallback: "speechSynthesis" }), {
          status: 501,
        })
      );
      await speakPromise;
    });

    expect(speakMock).not.toHaveBeenCalled();
  });

  it("falls back cleanly to speechSynthesis when /api/voice fetch rejects", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("offline"));

    const { result } = renderHook(() => useBuddyVoice());
    await act(async () => {
      await result.current.speak("Offline fallback", 40, "stressed");
    });

    expect(speakMock).toHaveBeenCalledTimes(1);
  });
});
