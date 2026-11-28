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
    expect(text.className).toContain("max-w-[65ch]");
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

  it("renders Nanay and Tatay circular .webp assets mapped by mood and buddyMode with active buddy name", () => {
    const { rerender } = render(
      <CornerBuddy
        character="nanay"
        buddyMode="patient"
        mood="chill"
        isSpeaking={false}
        dialogue="Take your time, anak."
        frustrationScore={0}
        muted={false}
        onToggleMute={vi.fn()}
      />
    );

    expect(screen.getByText("Nanay · Chill")).toBeInTheDocument();
    expect(screen.queryByTestId("corner-buddy-svg")).not.toBeInTheDocument();
    let img = screen.getByTestId("corner-buddy-image") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("/mascots/nanay/nanay-default.webp");

    // Frustrated in patient mode -> relaxed-frustration
    rerender(
      <CornerBuddy
        character="nanay"
        buddyMode="patient"
        mood="meltdown"
        isSpeaking={false}
        dialogue="Deep breaths, anak."
        frustrationScore={80}
        muted={false}
        onToggleMute={vi.fn()}
      />
    );
    img = screen.getByTestId("corner-buddy-image") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe(
      "/mascots/nanay/nanay-relaxed-frustration.webp"
    );
    expect(screen.getByTestId("corner-buddy-avatar").className).toContain(
      "animate-buddy-shake"
    );

    // Mid-frustration in extreme mode -> relaxed-frustration
    rerender(
      <CornerBuddy
        character="tatay"
        buddyMode="extreme"
        mood="annoyed"
        isSpeaking={false}
        dialogue="Anak, focus!"
        frustrationScore={25}
        muted={false}
        onToggleMute={vi.fn()}
      />
    );
    expect(screen.getByText("Tatay · Annoyed")).toBeInTheDocument();
    img = screen.getByTestId("corner-buddy-image") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe(
      "/mascots/tatay/tatay-relaxed-frustration.webp"
    );

    // Meltdown in extreme mode -> extreme-frustration
    rerender(
      <CornerBuddy
        character="tatay"
        buddyMode="extreme"
        mood="meltdown"
        isSpeaking={false}
        dialogue="Anak, hindi ka ba nag-aral?!"
        frustrationScore={100}
        muted={false}
        onToggleMute={vi.fn()}
      />
    );
    img = screen.getByTestId("corner-buddy-image") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe(
      "/mascots/tatay/tatay-extreme-frustration.webp"
    );
    expect(screen.queryByText(/100%/)).not.toBeInTheDocument();
  });

  it("supports desktop sidebar variant without changing mobile flow layout", () => {
    render(
      <CornerBuddy
        character="nanay"
        buddyMode="patient"
        mood="chill"
        isSpeaking={false}
        dialogue="Ready to study!"
        frustrationScore={0}
        muted={false}
        onToggleMute={vi.fn()}
        variant="sidebar"
      />
    );

    const aside = screen.getByLabelText(/study buddy mascot/i);
    expect(aside.className).toContain("lg:sticky");
    expect(aside.className).not.toContain("lg:fixed");
    expect(aside.className).toContain("relative");
    const dialogueEl = screen.getByText("Ready to study!");
    expect(dialogueEl.className).toContain("lg:max-h-none");
    expect(dialogueEl.className).toContain("lg:overflow-visible");
  });

  it("limits shake animation to meltdown only, anchors bubble origin to avatar, and crossfades control icons", () => {
    const { rerender } = render(
      <CornerBuddy
        mood="frustrated"
        isSpeaking={false}
        dialogue="Keep focusing!"
        frustrationScore={60}
        muted={false}
        onToggleMute={vi.fn()}
        variant="sidebar"
      />
    );

    expect(screen.getByTestId("corner-buddy-avatar").className).not.toContain(
      "animate-buddy-shake"
    );

    const statusBubble = screen.getByRole("status");
    expect(statusBubble.className).toContain("origin-bottom-right");
    expect(statusBubble.className).toContain("lg:origin-top");

    const muteBtn = screen.getByRole("button", { name: /mute buddy voice/i });
    expect(muteBtn.className).toContain("active:scale-[0.97]");
    expect(muteBtn.className).toContain("duration-150");
    expect(muteBtn.querySelectorAll(".icon-crossfade-layer")).toHaveLength(2);
    expect(muteBtn.querySelectorAll(".icon-crossfade-active")).toHaveLength(1);

    rerender(
      <CornerBuddy
        mood="meltdown"
        isSpeaking={false}
        dialogue="MAYDAY!"
        frustrationScore={90}
        muted={true}
        onToggleMute={vi.fn()}
        variant="sidebar"
      />
    );
    expect(screen.getByTestId("corner-buddy-avatar").className).toContain(
      "animate-buddy-shake"
    );
  });
});
