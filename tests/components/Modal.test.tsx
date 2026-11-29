// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { describe, expect, it } from "vitest";
import { Modal } from "@/components/Modal";

function ModalHarness() {
  const [open, setOpen] = useState(false);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  return (
    <div>
      <main data-testid="background-main">
        <button type="button" onClick={() => setOpen(true)}>
          Open modal
        </button>
      </main>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        ariaLabelledBy="harness-modal-title"
        initialFocusRef={cancelRef}
      >
        <h2 id="harness-modal-title">Confirm action</h2>
        <button ref={cancelRef} type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          Confirm
        </button>
      </Modal>
    </div>
  );
}

describe("Modal accessibility and scroll containment", () => {
  it("marks background siblings inert while open, traps Tab focus, restores focus on close, and applies overscroll containment", () => {
    render(<ModalHarness />);

    const trigger = screen.getByRole("button", { name: "Open modal" });
    const appRoot = trigger.closest("div")!.parentElement!;
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog");
    const backdrop = dialog.parentElement!;
    expect(backdrop.parentElement).toBe(document.body);
    expect(backdrop.className).toContain("overscroll-contain");
    expect(backdrop.className).toContain("overflow-hidden");
    expect(dialog.className).toContain("overscroll-contain");

    // Background sibling is inert while modal is open
    expect(appRoot.hasAttribute("inert")).toBe(true);

    const cancelBtn = screen.getByRole("button", { name: "Cancel" });
    const confirmBtn = screen.getByRole("button", { name: "Confirm" });
    expect(document.activeElement).toBe(cancelBtn);

    // Shift+Tab from first focusable wraps to last focusable inside modal
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(confirmBtn);

    // Tab from last focusable wraps back to first focusable inside modal
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(cancelBtn);

    // Closing removes inert and restores focus to the trigger button
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(appRoot.hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });
});
