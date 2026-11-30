// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsPage from "@/app/settings/page";

const pushMock = vi.fn();
const refreshMock = vi.fn();
const routerMock = { push: pushMock, refresh: refreshMock };

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
  usePathname: () => "/settings",
}));

describe("SettingsPage", () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    vi.clearAllMocks();
    storage.clear();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, val: string) => {
          storage.set(key, val);
        },
        removeItem: (key: string) => {
          storage.delete(key);
        },
        clear: () => {
          storage.clear();
        },
      },
    });
    delete document.documentElement.dataset.theme;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads settings, updates mascot and personality mode, switches theme, sets local password for OAuth user, and signs out", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            name: "Mina Cruz",
            email: "mina@example.com",
            hasPassword: false,
            buddyCharacter: "pip",
            buddyMode: "patient",
            buddyLanguage: "en",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            name: "Mina Cruz",
            email: "mina@example.com",
            hasPassword: false,
            buddyCharacter: "nanay",
            buddyMode: "patient",
            buddyLanguage: "en",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            name: "Mina Cruz",
            email: "mina@example.com",
            hasPassword: false,
            buddyCharacter: "nanay",
            buddyMode: "extreme",
            buddyLanguage: "en",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            name: "Mina Cruz",
            email: "mina@example.com",
            hasPassword: false,
            buddyCharacter: "nanay",
            buddyMode: "extreme",
            buddyLanguage: "tl",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, hasPassword: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    render(<SettingsPage />);

    await screen.findByText("Mina Cruz");
    expect(screen.getByText("mina@example.com")).toBeInTheDocument();

    // Select Nanay mascot
    const nanayBtn = screen.getByRole("button", { name: /Nanay/i });
    fireEvent.click(nanayBtn);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/settings",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ buddyCharacter: "nanay" }),
        })
      );
    });
    expect(nanayBtn).toHaveAttribute("aria-pressed", "true");

    // Switch to Extreme personality mode
    const extremeBtn = screen.getByRole("button", { name: /Extreme/i });
    fireEvent.click(extremeBtn);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/settings",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ buddyMode: "extreme" }),
        })
      );
    });
    expect(extremeBtn).toHaveAttribute("aria-pressed", "true");

    // Switch buddy language to Tagalog
    const tagalogBtn = screen.getByRole("button", { name: /Tagalog/i });
    fireEvent.click(tagalogBtn);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/settings",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ buddyLanguage: "tl" }),
        })
      );
    });
    expect(tagalogBtn).toHaveAttribute("aria-pressed", "true");

    // Switch color scheme (applies instant theme-changing guard without color transition lag)
    const oceanBtn = screen.getByRole("button", { name: /Ocean/i });
    fireEvent.click(oceanBtn);
    expect(document.documentElement.dataset.theme).toBe("ocean");
    expect(document.documentElement.classList.contains("theme-changing")).toBe(
      true
    );
    expect(window.localStorage.getItem("studybuddy_theme")).toBe("ocean");

    // Set Local Password form is visible because hasPassword === false
    fireEvent.change(screen.getByLabelText(/^New Password$/i), {
      target: { value: "StudyPass123!" },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm Password$/i), {
      target: { value: "StudyPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Set Local Password/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/auth/set-password",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ password: "StudyPass123!" }),
        })
      );
    });
    await waitFor(() => {
      expect(
        screen.queryByLabelText(/^New Password$/i)
      ).not.toBeInTheDocument();
    });

    // Sign out opens confirmation modal portaled to document.body and locks body scroll
    fireEvent.click(screen.getByRole("button", { name: /Sign out/i }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/Sign out of StudyBuddy\?/i);
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe("hidden");
    expect(fetchMock).not.toHaveBeenCalledWith("/api/auth/logout", {
      method: "POST",
    });

    // Cancel closes the modal and unlocks body scroll
    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");

    // Reopen and close with Escape
    fireEvent.click(screen.getByRole("button", { name: /Sign out/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");

    // Reopen and close via backdrop click
    fireEvent.click(screen.getByRole("button", { name: /Sign out/i }));
    const backdropDialog = screen.getByRole("dialog");
    fireEvent.click(backdropDialog.parentElement!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");

    // Reopen and confirm Sign out inside modal
    fireEvent.click(screen.getByRole("button", { name: /Sign out/i }));
    const confirmButtons = screen.getAllByRole("button", { name: /Sign out/i });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/auth/logout", {
        method: "POST",
      });
      expect(pushMock).toHaveBeenCalledWith("/auth");
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });
  });

  it("renders shimmer skeleton loaders while settings are loading", () => {
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(new Promise(() => {}));

    render(<SettingsPage />);

    expect(screen.getAllByTestId("skeleton").length).toBeGreaterThan(3);
  });

  it("hides the Set Local Password form when hasPassword is true", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Leo Tan",
          email: "leo@example.com",
          hasPassword: true,
          buddyCharacter: "tatay",
          buddyMode: "extreme",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<SettingsPage />);

    await screen.findByText("Leo Tan");
    expect(screen.queryByLabelText(/^New Password$/i)).not.toBeInTheDocument();
  });

  it("pulses save confirmation once and animates Sign out modal with trigger origin and exit transition", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            name: "Leo Tan",
            email: "leo@example.com",
            hasPassword: true,
            buddyCharacter: "pip",
            buddyMode: "patient",
            buddyLanguage: "en",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            name: "Leo Tan",
            email: "leo@example.com",
            hasPassword: true,
            buddyCharacter: "nanay",
            buddyMode: "patient",
            buddyLanguage: "en",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const { container } = render(<SettingsPage />);
    const nanayBtn = await screen.findByRole("button", { name: /Nanay/i });
    expect(nanayBtn.className).toContain("active:scale-[0.97]");
    expect(nanayBtn.className).toContain("duration-150");

    fireEvent.click(nanayBtn);
    const savedBadge = await screen.findByText("Preferences saved.");
    expect(savedBadge.className).toContain("animate-success-pulse-in");

    fireEvent.click(screen.getByRole("button", { name: /Sign out/i }));
    const dialog = screen.getByRole("dialog");
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(dialog.className).toContain("origin-bottom");
    const cancelBtn = screen.getByRole("button", { name: /Cancel/i });
    expect(document.activeElement).toBe(cancelBtn);
    fireEvent.click(cancelBtn);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const exitingCard = document.body.querySelector(".animate-modal-out");
    expect(exitingCard).toBeInTheDocument();
    expect(exitingCard?.parentElement).toHaveAttribute("inert");
  });

  it("optimistically marks selected mascot active before PATCH resolves and rolls back on failure", async () => {
    let resolvePatch!: (res: Response) => void;
    const patchPromise = new Promise<Response>((resolve) => {
      resolvePatch = resolve;
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            name: "Leo Tan",
            email: "leo@example.com",
            hasPassword: true,
            buddyCharacter: "pip",
            buddyMode: "patient",
            buddyLanguage: "en",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockReturnValueOnce(patchPromise);

    render(<SettingsPage />);
    const pipBtn = await screen.findByRole("button", { name: /Pip/i });
    const nanayBtn = screen.getByRole("button", { name: /Nanay/i });

    expect(pipBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(nanayBtn);

    // Immediately active before network settles
    expect(nanayBtn).toHaveAttribute("aria-pressed", "true");

    // Server rejects -> rolls back cleanly to Pip
    resolvePatch(
      new Response(JSON.stringify({ error: "Save failed" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    );

    await waitFor(() => {
      expect(pipBtn).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("alert")).toHaveTextContent("Save failed");
    });
  });
});
