// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ResultsPage from "@/app/results/[sessionId]/page";

const pushMock = vi.fn();
const routerMock = { push: pushMock, replace: vi.fn() };
const speakMock = vi.fn();
const stopMock = vi.fn();
const toggleMuteMock = vi.fn();
let mockMuted = false;
let mockAutoplayBlocked = false;

vi.mock("next/navigation", () => ({
  useParams: () => ({ sessionId: "sess_1" }),
  usePathname: () => "/results/sess_1",
  useRouter: () => routerMock,
}));

vi.mock("@/hooks/useBuddyVoice", () => ({
  useBuddyVoice: () => ({
    speak: speakMock,
    stop: stopMock,
    isSpeaking: false,
    muted: mockMuted,
    toggleMute: toggleMuteMock,
    autoplayBlocked: mockAutoplayBlocked,
  }),
}));

const MOCK_RESULTS = {
  sessionId: "sess_1",
  deckId: "deck_1",
  deckTitle: "El Filibusterismo",
  status: "completed",
  score: 8,
  wrongCount: 2,
  totalQuestions: 10,
  frustrationScore: 20,
  peakFrustration: 40,
  moodState: "annoyed",
  closingReaction: {
    mood: "happy",
    line: "Okay, 8/10?! You actually cooked on this one. My stress meter barely moved!",
  },
  attempts: [],
};

describe("ResultsPage voice playback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMuted = false;
    mockAutoplayBlocked = false;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("auto-speaks Pip's closing reaction on load and replays it when Play Pip's Closing Remarks is clicked", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(MOCK_RESULTS), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<ResultsPage />);

    await waitFor(() => {
      expect(speakMock).toHaveBeenCalledTimes(1);
    });
    expect(
      screen.getByText(MOCK_RESULTS.closingReaction.line)
    ).toBeInTheDocument();
    expect(speakMock).toHaveBeenCalledWith(
      MOCK_RESULTS.closingReaction.line,
      MOCK_RESULTS.peakFrustration,
      MOCK_RESULTS.closingReaction.mood,
      "pip",
      "en"
    );

    const playBtn = screen.getByRole("button", {
      name: /Play Pip's Closing Remarks/i,
    });
    fireEvent.click(playBtn);

    expect(speakMock).toHaveBeenCalledTimes(2);
  });

  it("does not auto-speak when voice is muted", async () => {
    mockMuted = true;
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(MOCK_RESULTS), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<ResultsPage />);

    await screen.findByText(/You scored 8\/10/i);
    expect(speakMock).not.toHaveBeenCalled();
  });

  it("retries the same quiz deck via POST /api/decks/[deckId]/retake when Retry This Quiz is clicked", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(MOCK_RESULTS), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ sessionId: "sess_retake_1", deckId: "deck_1" }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<ResultsPage />);

    const retryBtn = await screen.findByRole("button", {
      name: /Retry This Quiz/i,
    });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/quiz/sess_retake_1");
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/decks/deck_1/retake", {
      method: "POST",
    });
  });

  it("auto-speaks closing remarks with the user's buddyCharacter and buddyLanguage and surfaces autoplay prompt when blocked", async () => {
    mockAutoplayBlocked = true;
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ...MOCK_RESULTS,
          buddyCharacter: "nanay",
          buddyLanguage: "tl",
          closingReaction: {
            mood: "happy",
            line: "Ang galing mo, anak! 8/10 — proud na proud si Nanay!",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<ResultsPage />);

    await waitFor(() => {
      expect(speakMock).toHaveBeenCalledWith(
        "Ang galing mo, anak! 8/10 — proud na proud si Nanay!",
        MOCK_RESULTS.peakFrustration,
        "happy",
        "nanay",
        "tl"
      );
    });
    expect(
      screen.getByRole("button", { name: /Play Nanay's Closing Remarks/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Tap to hear Nanay's closing remarks/i)
    ).toBeInTheDocument();
  });
});
