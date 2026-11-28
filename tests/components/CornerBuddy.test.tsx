// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CornerBuddy } from "@/components/CornerBuddy";
import type { BuddyVisualMood } from "@/lib/frustration";

describe("CornerBuddy mascot component", () => {
  const allMoods: BuddyVisualMood[] = [
    "chill",
    "annoyed",
    "stressed",
    "frustrated",
    "meltdown",
    "happy",
  ];

  it("renders distinct expressions and accessible mood labels for all 6 moods", () => {
    for (const mood of allMoods) {
      const { unmount } = render(
        <CornerBuddy
          mood={mood}
          isSpeaking={false}
          dialogue={`Line for ${mood}`}
          frustrationScore={mood === "meltdown" ? 90 : 20}
          muted={false}
          onToggleMute={vi.fn()}
          variant="inline"
        />
      );
      expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute(
        "data-mood",
        mood
      );
      expect(screen.getByText(`Line for ${mood}`)).toBeInTheDocument();
      unmount();
    }
  });

  it("applies speaking animation when isSpeaking is true and triggers mute toggle", () => {
    const onToggleMute = vi.fn();
    render(
      <CornerBuddy
        mood="frustrated"
        isSpeaking={true}
        dialogue="Focus up!"
        frustrationScore={60}
        muted={false}
        onToggleMute={onToggleMute}
      />
    );

    expect(screen.getByTestId("corner-buddy-avatar").className).toContain(
      "animate-buddy-talk"
    );

    const muteBtn = screen.getByRole("button", { name: /mute buddy voice/i });
    fireEvent.click(muteBtn);
    expect(onToggleMute).toHaveBeenCalledTimes(1);
  });

  it("hides the speech bubble when dialogue is empty while keeping mood, frustration, and mute visible", () => {
    render(
      <CornerBuddy
        mood="annoyed"
        isSpeaking={false}
        dialogue=""
        frustrationScore={20}
        muted={false}
        onToggleMute={vi.fn()}
      />
    );

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute(
      "data-mood",
      "annoyed"
    );
    expect(screen.getByText(/Pip · Annoyed \(20%\)/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /mute buddy voice/i })
    ).toBeInTheDocument();
  });
});
