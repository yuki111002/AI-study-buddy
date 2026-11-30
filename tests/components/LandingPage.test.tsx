// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LandingPage from "@/app/page";

const speakMock = vi.fn();
const unlockAudioMock = vi.fn();

vi.mock("@/hooks/useBuddyVoice", () => ({
  useBuddyVoice: () => ({
    speak: speakMock,
    stop: vi.fn(),
    unlockAudio: unlockAudioMock,
    isSpeaking: false,
    muted: false,
    toggleMute: vi.fn(),
    supported: true,
    autoplayBlocked: false,
  }),
  unlockBuddyAudio: () => unlockAudioMock(),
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

    const brandLogo = header.querySelector('img[src="/StudyBuddy-logo.jpg"]');
    expect(brandLogo).toBeInTheDocument();
    expect(brandLogo?.className).toContain("rounded-lg");
    expect(brandLogo?.className).toContain("w-7");
    expect(brandLogo?.className).toContain("h-7");
    expect(brandLogo?.className).toContain("object-cover");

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

    // Clicking a mood preview button triggers real /api/voice playback with preview: true
    speakMock.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /^Hyped$/i }));
    expect(speakMock).toHaveBeenCalledWith(
      expect.any(String),
      10,
      "happy",
      "tatay",
      "en",
      { preview: true }
    );
  });
});
