// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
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

  it("renders floating navbar, highlighter stroke on 'loses it.', 3-tab buddy switcher, and open non-boxy 01/02/03 features", () => {
    const { container } = render(<LandingPage />);

    const header = screen.getByRole("banner");
    expect(header.className).toContain("rounded-2xl");

    expect(container.querySelector(".highlighter-stroke")).toBeInTheDocument();

    // 3-tab buddy switcher (Pip | Nanay | Tatay) inside the single focal card
    const pipTab = screen.getByRole("button", { name: /^Pip$/i });
    const nanayTab = screen.getByRole("button", { name: /^Nanay$/i });
    const tatayTab = screen.getByRole("button", { name: /^Tatay$/i });
    expect(pipTab).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(nanayTab);
    expect(nanayTab).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("corner-buddy-image")).toHaveAttribute(
      "data-character",
      "nanay"
    );

    fireEvent.click(tatayTab);
    expect(tatayTab).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("corner-buddy-image")).toHaveAttribute(
      "data-character",
      "tatay"
    );

    // 01 / 02 / 03 features sit openly without bordered card boxes
    const featuresSection = screen.getByLabelText("How StudyBuddy works");
    const firstFeature = within(featuresSection).getByText("01").closest("div")!;
    expect(firstFeature.className).not.toContain("bg-card");
    expect(firstFeature.className).not.toContain("border ");
  });
});
