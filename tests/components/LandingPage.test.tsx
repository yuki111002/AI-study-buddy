// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LandingPage from "@/app/page";

vi.mock("@/hooks/useBuddyVoice", () => ({
  useBuddyVoice: () => ({
    speak: vi.fn(),
    stop: vi.fn(),
    unlockAudio: vi.fn(),
    isSpeaking: false,
    muted: false,
    toggleMute: vi.fn(),
    supported: true,
    autoplayBlocked: false,
  }),
}));

describe("LandingPage deduplicated CTAs", () => {
  it("keeps only Sign in in the top navbar and only Start a 10-question quiz in the hero", () => {
    render(<LandingPage />);

    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: /^Sign in$/i })).toHaveAttribute(
      "href",
      "/auth"
    );
    expect(
      within(header).queryByRole("link", { name: /Get started/i })
    ).not.toBeInTheDocument();

    const main = screen.getByRole("main");
    expect(
      within(main).getByRole("link", { name: /Start a 10-question quiz/i })
    ).toHaveAttribute("href", "/auth?mode=register");
    expect(
      within(main).queryByRole("link", { name: /^Sign in$/i })
    ).not.toBeInTheDocument();

    expect(screen.getAllByRole("link", { name: /^Sign in$/i })).toHaveLength(1);
  });
});
