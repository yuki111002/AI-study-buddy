// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DecksPage from "@/app/decks/page";

const pushMock = vi.fn();
const routerMock = { push: pushMock, replace: vi.fn() };

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
  usePathname: () => "/decks",
}));

const MOCK_DECKS = {
  user: { id: "user_1", name: "Alex", email: "alex@example.com" },
  decks: [
    {
      id: "deck_ongoing",
      title: "Ongoing Deck",
      questionCount: 10,
      attemptCount: 1,
      activeSession: { id: "sess_live_1", currentIndex: 2 },
      createdAt: "2026-11-28T10:00:00Z",
    },
    {
      id: "deck_done",
      title: "Completed Deck",
      questionCount: 10,
      attemptCount: 2,
      activeSession: null,
      createdAt: "2026-11-27T10:00:00Z",
    },
  ],
};

describe("DecksPage conditional actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows Continue + Retake for ongoing decks and Retake + New Questions for completed decks", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(MOCK_DECKS), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ sessionId: "sess_regen_1", deckId: "deck_new" }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<DecksPage />);

    await screen.findByText("Ongoing Deck");
    expect(screen.getAllByRole("button", { name: /Retake/i })).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: /Continue \(Q3\/10\)/i })
    ).toHaveAttribute("href", "/quiz/sess_live_1");

    const newQuestionsBtns = screen.getAllByRole("button", {
      name: /New Questions/i,
    });
    expect(newQuestionsBtns).toHaveLength(1);

    fireEvent.click(newQuestionsBtns[0]);
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/quiz/sess_regen_1");
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/decks/deck_done/regenerate", {
      method: "POST",
    });
  });
});
