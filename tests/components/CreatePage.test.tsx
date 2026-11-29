// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CreateQuizPage from "@/app/create/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/create",
}));

describe("CreateQuizPage staged loading feedback", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("displays live progress stages and elapsed time while generating a quiz", async () => {
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(new Promise(() => {}));

    render(<CreateQuizPage />);

    fireEvent.change(screen.getByLabelText(/Topic Title/i), {
      target: { value: "Cell Biology" },
    });
    const notesTextarea = screen.getByLabelText(/Paste Study Notes/i);
    expect(notesTextarea).toHaveAttribute("rows", "7");
    expect(notesTextarea.className).toContain("auto-size-textarea");
    fireEvent.change(notesTextarea, {
      target: { value: "Mitochondria generate ATP for cellular processes." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Generate 10-Question Quiz/i })
    );

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(
      /This usually takes around 30 to 60 seconds/i
    );
    expect(status).toHaveTextContent(/Reading your notes/i);
    expect(status).toHaveTextContent(/0s/i);

    const progressFill = status.querySelector(".origin-left") as HTMLElement | null;
    expect(progressFill).toBeInTheDocument();
    expect(progressFill?.style.transform).toMatch(/^scaleX\(/);

    await act(async () => {
      vi.advanceTimersByTime(4000);
    });
    expect(status).toHaveTextContent(/Crafting 10 questions/i);
    expect(status).toHaveTextContent(/4s/i);

    await act(async () => {
      vi.advanceTimersByTime(14000);
    });
    expect(status).toHaveTextContent(/Waking up your study buddy/i);
    expect(status).toHaveTextContent(/18s/i);
  });
});
