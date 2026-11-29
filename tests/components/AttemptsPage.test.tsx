// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AttemptsPage from "@/app/attempts/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/attempts",
}));

const MOCK_ATTEMPTS = {
  user: { id: "user_1", name: "Alex", email: "alex@example.com" },
  attempts: [
    {
      id: "att_1",
      deckId: "deck_1",
      deckTitle: "Cellular Respiration",
      score: 9,
      wrongCount: 1,
      currentIndex: 10,
      frustrationScore: 10,
      peakFrustration: 20,
      moodState: "chill",
      status: "completed",
      startedAt: "2026-11-28T10:00:00Z",
      completedAt: "2026-11-28T10:05:00Z",
    },
    {
      id: "att_2",
      deckId: "deck_2",
      deckTitle: "TCP/IP Networking",
      score: 4,
      wrongCount: 2,
      currentIndex: 6,
      frustrationScore: 40,
      peakFrustration: 40,
      moodState: "stressed",
      status: "in_progress",
      startedAt: "2026-11-27T10:00:00Z",
      completedAt: null,
    },
  ],
};

describe("AttemptsPage live search & design ergonomics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("filters attempts live by topic title, supports clearing search, and applies safe-area bottom padding", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(MOCK_ATTEMPTS), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const { container } = render(<AttemptsPage />);
    await screen.findByText("Cellular Respiration");
    expect(screen.getByText("TCP/IP Networking")).toBeInTheDocument();

    const main = container.querySelector("main")!;
    expect(main.className).toContain("env(safe-area-inset-bottom)");

    const searchLandmark = container.querySelector("search");
    expect(searchLandmark).toBeInTheDocument();

    const searchInput = screen.getByRole("searchbox", {
      name: /filter quiz attempts/i,
    });
    fireEvent.change(searchInput, { target: { value: "tcp" } });

    expect(screen.queryByText("Cellular Respiration")).not.toBeInTheDocument();
    expect(screen.getByText("TCP/IP Networking")).toBeInTheDocument();

    // No match state with clear recovery button
    fireEvent.change(searchInput, { target: { value: "quantum" } });
    expect(screen.getByText(/no attempts match/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: /clear search/i })[0]);
    expect(screen.getByText("Cellular Respiration")).toBeInTheDocument();
    expect(screen.getByText("TCP/IP Networking")).toBeInTheDocument();
  });
});
