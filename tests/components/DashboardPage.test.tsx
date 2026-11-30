// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/dashboard/page";

const pushMock = vi.fn();
const replaceMock = vi.fn();
const routerMock = { push: pushMock, replace: replaceMock };

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
  usePathname: () => "/dashboard",
}));

const MOCK_DASHBOARD = {
  user: { id: "user_1", name: "Alex", email: "alex@example.com" },
  buddyCharacter: "nanay",
  buddyMode: "extreme",
  buddyLanguage: "tl",
  stats: {
    quizzesCompleted: 1,
    averageScore: 80,
    peakFrustrationSurvived: 40,
  },
  decks: [
    {
      id: "deck_saved",
      title: "El Filibusterismo",
      questionCount: 10,
      attemptCount: 1,
      hasSourceText: true,
      activeSession: { id: "sess_draft_42", currentIndex: 3 },
      createdAt: "2026-11-28T10:00:00Z",
    },
    {
      id: "deck_legacy",
      title: "Older Biology",
      questionCount: 10,
      attemptCount: 2,
      hasSourceText: false,
      activeSession: null,
      createdAt: "2026-11-27T10:00:00Z",
    },
  ],
  recentSessions: [],
};

describe("DashboardPage saved deck actions & skeleton loading", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.history.replaceState({}, "", "/dashboard");
  });

  it("renders shimmer skeleton loaders while loading", () => {
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(new Promise(() => {}));

    render(<DashboardPage />);

    expect(screen.getAllByTestId("skeleton").length).toBeGreaterThan(3);
  });

  it("shows Continue + Retake for ongoing decks and Retake + New Questions for completed decks", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(MOCK_DASHBOARD), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ sessionId: "sess_retake", deckId: "deck_saved" }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<DashboardPage />);

    const retakeButtons = await screen.findAllByRole("button", {
      name: /Retake/i,
    });
    expect(retakeButtons).toHaveLength(2);

    const continueLinks = screen.getAllByRole("link", {
      name: /Continue \(Q4\/10\)/i,
    });
    expect(continueLinks).toHaveLength(1);
    expect(continueLinks[0]).toHaveAttribute("href", "/quiz/sess_draft_42");

    // Only deck_legacy (activeSession === null) renders New Questions
    const newQuestionButtons = screen.getAllByRole("button", {
      name: /New Questions/i,
    });
    expect(newQuestionButtons).toHaveLength(1);

    fireEvent.click(retakeButtons[0]);
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/quiz/sess_retake");
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/decks/deck_saved/retake", {
      method: "POST",
    });
  });

  it("calls POST /api/decks/[deckId]/regenerate when New Questions is clicked on a completed deck", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(MOCK_DASHBOARD), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sessionId: "sess_regen_legacy",
            deckId: "deck_new",
            questionCount: 10,
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<DashboardPage />);

    const regenBtn = await screen.findByRole("button", {
      name: /New Questions/i,
    });
    fireEvent.click(regenBtn);

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/quiz/sess_regen_legacy");
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/decks/deck_legacy/regenerate", {
      method: "POST",
    });
  });

  it("limits Saved Study Decks and Recent Quiz Attempts previews to 3 items and renders See more links", async () => {
    const fiveDecks = Array.from({ length: 5 }, (_, i) => ({
      id: `deck_${i + 1}`,
      title: `Deck Title ${i + 1}`,
      questionCount: 10,
      attemptCount: 1,
      hasSourceText: true,
      createdAt: "2026-11-28T10:00:00Z",
    }));
    const fiveSessions = Array.from({ length: 5 }, (_, i) => ({
      id: `sess_${i + 1}`,
      deckId: `deck_${i + 1}`,
      deckTitle: `Attempt Topic ${i + 1}`,
      score: 8,
      wrongCount: 2,
      currentIndex: 10,
      frustrationScore: 20,
      peakFrustration: 40,
      moodState: "annoyed",
      status: "completed",
      startedAt: "2026-11-28T10:00:00Z",
      completedAt: "2026-11-28T10:05:00Z",
    }));

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ...MOCK_DASHBOARD,
          decks: fiveDecks,
          recentSessions: fiveSessions,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<DashboardPage />);

    await screen.findByText("Deck Title 1");
    expect(screen.getByText("Deck Title 3")).toBeInTheDocument();
    expect(screen.queryByText("Deck Title 4")).not.toBeInTheDocument();

    expect(screen.getByText("Attempt Topic 1")).toBeInTheDocument();
    expect(screen.getByText("Attempt Topic 3")).toBeInTheDocument();
    expect(screen.queryByText("Attempt Topic 4")).not.toBeInTheDocument();

    const seeMoreLinks = screen.getAllByRole("link", { name: /See more/i });
    const hrefs = seeMoreLinks.map((l) => l.getAttribute("href"));
    expect(hrefs).toContain("/decks");
    expect(hrefs).toContain("/attempts");

    // Verify 30ms stagger indices and 0.97 press feedback on deck/attempt rows
    const deckItem = screen.getByText("Deck Title 2").closest("li")!;
    expect(deckItem.className).toContain("animate-list-item");
    expect(deckItem.style.getPropertyValue("--stagger-index")).toBe("1");

    const attemptItem = screen.getByText("Attempt Topic 3").closest("li")!;
    expect(attemptItem.className).toContain("animate-list-item");
    expect(attemptItem.style.getPropertyValue("--stagger-index")).toBe("2");
  });

  it("renders the Active Study Buddy strip with Customize link and open metric columns with progress bars", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(MOCK_DASHBOARD), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<DashboardPage />);

    await screen.findByText("El Filibusterismo");

    const buddyStrip = screen.getByTestId("active-buddy-strip");
    expect(buddyStrip).toHaveTextContent(/Nanay/i);
    expect(buddyStrip).toHaveTextContent(/Extreme/i);
    expect(buddyStrip).toHaveTextContent(/Tagalog/i);
    expect(
      screen.getByRole("link", { name: /Customize/i })
    ).toHaveAttribute("href", "/settings");

    const statsSection = screen.getByLabelText("Study statistics");
    expect(statsSection.className).toContain("divide-");
    expect(
      statsSection.querySelector('[data-testid="avg-score-bar"]')
    ).toHaveStyle({ width: "80%" });
    expect(
      statsSection.querySelector('[data-testid="peak-frustration-bar"]')
    ).toHaveStyle({ width: "40%" });
  });

  it("renders elevated deck/attempt sections with color-coded score pills (high >=7, mid 4-6, low <=3)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ...MOCK_DASHBOARD,
          recentSessions: [
            {
              id: "sess_high",
              deckId: "deck_saved",
              deckTitle: "High Score Topic",
              score: 9,
              wrongCount: 1,
              currentIndex: 10,
              frustrationScore: 10,
              peakFrustration: 10,
              moodState: "chill",
              status: "completed",
              startedAt: "2026-11-28T10:00:00Z",
              completedAt: "2026-11-28T10:05:00Z",
            },
            {
              id: "sess_mid",
              deckId: "deck_saved",
              deckTitle: "Mid Score Topic",
              score: 5,
              wrongCount: 5,
              currentIndex: 10,
              frustrationScore: 50,
              peakFrustration: 60,
              moodState: "stressed",
              status: "completed",
              startedAt: "2026-11-28T09:00:00Z",
              completedAt: "2026-11-28T09:05:00Z",
            },
            {
              id: "sess_low",
              deckId: "deck_saved",
              deckTitle: "Low Score Topic",
              score: 2,
              wrongCount: 8,
              currentIndex: 10,
              frustrationScore: 80,
              peakFrustration: 90,
              moodState: "meltdown",
              status: "completed",
              startedAt: "2026-11-28T08:00:00Z",
              completedAt: "2026-11-28T08:05:00Z",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<DashboardPage />);
    await screen.findByText("High Score Topic");

    const decksSection = screen.getByRole("heading", { name: /Saved study decks/i }).closest("section")!;
    const attemptsSection = screen.getByRole("heading", { name: /Recent quiz attempts/i }).closest("section")!;
    expect(decksSection.className).toContain("bg-card");
    expect(decksSection.className).toContain("rounded-2xl");
    expect(decksSection.className).toContain("shadow-sm");
    expect(attemptsSection.className).toContain("bg-card");
    expect(attemptsSection.className).toContain("rounded-2xl");

    const highPill = screen.getByText("9/10");
    const midPill = screen.getByText("5/10");
    const lowPill = screen.getByText("2/10");
    expect(highPill).toHaveAttribute("data-score-tier", "high");
    expect(midPill).toHaveAttribute("data-score-tier", "mid");
    expect(lowPill).toHaveAttribute("data-score-tier", "low");
  });

  it("displays BookOpeningOverlay when arriving with ?welcome=1 from Google OAuth and cleans the URL", async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/dashboard?welcome=1");
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(MOCK_DASHBOARD), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<DashboardPage />);
    expect(screen.getByTestId("book-opening-overlay")).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(800);
    });

    expect(replaceMock).toHaveBeenCalledWith("/dashboard");
    expect(screen.queryByTestId("book-opening-overlay")).not.toBeInTheDocument();
  });
});
