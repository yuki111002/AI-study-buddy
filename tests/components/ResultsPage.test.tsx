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
      "en",
      { buddyMode: "patient" }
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
        "tl",
        { buddyMode: "patient" }
      );
    });
    const playBtn = screen.getByRole("button", {
      name: /Play Nanay's Closing Remarks/i,
    });
    expect(playBtn).toBeInTheDocument();
    const volumeIcon = playBtn.querySelector("svg");
    expect(volumeIcon?.getAttribute("class")).toContain("text-on-primary");
    expect(volumeIcon?.getAttribute("class")).not.toContain("text-primary");
    expect(
      screen.getByText(/Tap to hear Nanay's closing remarks/i)
    ).toBeInTheDocument();
  });

  it("staggers question review cards by index and uses 0.97 button press feedback", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ...MOCK_RESULTS,
          attempts: [
            {
              id: "att_1",
              questionId: "q_1",
              orderIndex: 0,
              prompt: "First question?",
              options: ["A", "B", "C", "D"],
              selectedIndex: 0,
              correctIndex: 0,
              isCorrect: true,
              frustrationAfter: 0,
              moodAfter: "chill",
              buddyLine: "Nice!",
              explanation: "Because A.",
            },
            {
              id: "att_2",
              questionId: "q_2",
              orderIndex: 1,
              prompt: "Second question?",
              options: ["A", "B", "C", "D"],
              selectedIndex: 1,
              correctIndex: 2,
              isCorrect: false,
              frustrationAfter: 20,
              moodAfter: "annoyed",
              buddyLine: "Oops!",
              explanation: "Because C.",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<ResultsPage />);
    const secondPrompt = await screen.findByText(/2\. Second question\?/i);
    const article = secondPrompt.closest("article")!;
    expect(article.className).toContain("animate-list-item");
    expect(article.style.getPropertyValue("--stagger-index")).toBe("1");

    expect(secondPrompt.className).not.toContain("max-w-[65ch]");
    expect(secondPrompt.className).toContain("max-w-none");
    expect(secondPrompt.className).toContain("w-full");

    const questionHeader = secondPrompt.parentElement!;
    expect(questionHeader.className).toContain("flex-col-reverse");
    expect(questionHeader.className).toContain("sm:flex-row");
    expect(questionHeader.className).toContain("sm:items-start");
    expect(questionHeader.className).toContain("sm:justify-between");

    const missedBadge = screen.getByText(/Missed · Frustration 20%/i);
    expect(missedBadge.className).toContain("self-start");
    expect(missedBadge.className).toContain("shrink-0");

    const explanationP = screen.getByText(/Because C\./i).closest("p")!;
    expect(explanationP.className).not.toContain("max-w-[65ch]");
    expect(explanationP.className).toContain("w-full");
    expect(explanationP.className).toContain("max-w-none");
    expect(explanationP.className).toContain("text-left");
    expect(explanationP.className).toContain("leading-relaxed");

    const buddyLineP = screen.getByText(/Oops!/i).closest("p")!;
    expect(buddyLineP.className).not.toContain("max-w-[65ch]");
    expect(buddyLineP.className).toContain("w-full");
    expect(buddyLineP.className).toContain("max-w-none");
    expect(buddyLineP.className).toContain("text-left");
    expect(buddyLineP.className).toContain("leading-relaxed");

    const retryBtn = screen.getByRole("button", { name: /Retry This Quiz/i });
    expect(retryBtn.className).toContain("active:scale-[0.97]");
    expect(retryBtn.className).toContain("duration-150");
  });

  it("defers rendering with deferred-review-card only on below-the-fold review items", async () => {
    const attempts = Array.from({ length: 5 }, (_, idx) => ({
      id: `att_${idx + 1}`,
      questionId: `q_${idx + 1}`,
      orderIndex: idx,
      prompt: `Question prompt ${idx + 1}?`,
      options: ["A", "B", "C", "D"],
      selectedIndex: 0,
      correctIndex: 0,
      isCorrect: true,
      frustrationAfter: 0,
      moodAfter: "chill",
      buddyLine: "Nice!",
      explanation: "Because A.",
    }));

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ...MOCK_RESULTS, attempts }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<ResultsPage />);
    const firstCard = (await screen.findByText(/1\. Question prompt 1\?/i)).closest("article")!;
    const fourthCard = screen.getByText(/4\. Question prompt 4\?/i).closest("article")!;

    expect(firstCard.className).not.toContain("deferred-review-card");
    expect(fourthCard.className).toContain("deferred-review-card");
  });

  it("uses the dynamic buddy name (Nanay said: / Tatay said:) in question-by-question review cards", async () => {
    const sampleAttempt = {
      id: "att_nanay",
      questionId: "q_1",
      orderIndex: 0,
      prompt: "Who wrote Noli Me Tangere?",
      options: ["Rizal", "Bonifacio", "Mabini", "Luna"],
      selectedIndex: 0,
      correctIndex: 0,
      isCorrect: true,
      frustrationAfter: 0,
      moodAfter: "chill",
      buddyLine: "Magaling, anak!",
      explanation: "Jose Rizal wrote Noli Me Tangere.",
    };

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ...MOCK_RESULTS,
            buddyCharacter: "nanay",
            attempts: [sampleAttempt],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ...MOCK_RESULTS,
            sessionId: "sess_tatay",
            buddyCharacter: "tatay",
            attempts: [{ ...sampleAttempt, id: "att_tatay", buddyLine: "Ayos, anak!" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const { unmount } = render(<ResultsPage />);
    const nanayLine = await screen.findByText(/Nanay said:/i);
    expect(nanayLine).toBeInTheDocument();
    expect(nanayLine.textContent).toContain("Magaling, anak!");
    expect(screen.queryByText(/Pip said:/i)).not.toBeInTheDocument();
    unmount();

    render(<ResultsPage />);
    const tatayLine = await screen.findByText(/Tatay said:/i);
    expect(tatayLine).toBeInTheDocument();
    expect(tatayLine.textContent).toContain("Ayos, anak!");
    expect(screen.queryByText(/Pip said:/i)).not.toBeInTheDocument();
  });
});
