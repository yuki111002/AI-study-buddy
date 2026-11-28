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

  it("hides the speech bubble when dialogue is empty and hides frustration percentages while keeping mood and mute visible", () => {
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
    expect(screen.getByText("Pip · Annoyed")).toBeInTheDocument();
    expect(screen.queryByText(/20%/)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /mute buddy voice/i })
    ).toBeInTheDocument();
  });

  it("uses left-aligned speech bubble text, docks in flow on mobile (lg:fixed on desktop), and supports minimizing the bubble", () => {
    render(
      <CornerBuddy
        mood="chill"
        isSpeaking={false}
        dialogue="Here is a detailed explanation of the concept."
        frustrationScore={60}
        muted={false}
        onToggleMute={vi.fn()}
        variant="fixed"
      />
    );

    const aside = screen.getByLabelText(/study buddy mascot/i);
    expect(aside.className).toContain("lg:fixed");
    expect(aside.className).not.toMatch(/(?:^|\s)fixed(?:\s|$)/);
    expect(screen.queryByText(/60%/)).not.toBeInTheDocument();

    const text = screen.getByText("Here is a detailed explanation of the concept.");
    expect(text.className).toContain("text-left");
    expect(text.className).not.toContain("text-justify");

    const minimizeBtn = screen.getByRole("button", { name: /minimize pip/i });
    fireEvent.click(minimizeBtn);
    expect(
      screen.queryByText("Here is a detailed explanation of the concept.")
    ).not.toBeInTheDocument();

    const expandBtn = screen.getByRole("button", { name: /show pip/i });
    fireEvent.click(expandBtn);
    expect(
      screen.getByText("Here is a detailed explanation of the concept.")
    ).toBeInTheDocument();
  });
});
