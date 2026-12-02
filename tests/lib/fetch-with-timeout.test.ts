// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FetchTimeoutError,
  OfflineError,
  fetchWithTimeout,
} from "@/lib/fetch-with-timeout";

describe("fetchWithTimeout (bad connection handling)", () => {
  const originalOnLine = navigator.onLine;

  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: originalOnLine,
    });
  });

  it("throws OfflineError immediately when navigator.onLine is false", async () => {
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: false,
    });
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await expect(fetchWithTimeout("/api/dashboard")).rejects.toBeInstanceOf(
      OfflineError
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects with FetchTimeoutError when fetch hangs past timeoutMs", async () => {
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(new Promise(() => {}));

    const promise = fetchWithTimeout("/api/dashboard", undefined, 5000);
    const assertion = expect(promise).rejects.toBeInstanceOf(FetchTimeoutError);
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
  });

  it("passes init straight through to global fetch and resolves normally", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );

    const res = await fetchWithTimeout(
      "/api/decks/deck_1/retake",
      { method: "POST" },
      15000
    );
    expect(res.ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith("/api/decks/deck_1/retake", {
      method: "POST",
    });
  });
});
