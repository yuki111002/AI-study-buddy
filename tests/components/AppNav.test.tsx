// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppNav } from "@/components/AppNav";

const pushMock = vi.fn();
const refreshMock = vi.fn();
const routerMock = { push: pushMock, refresh: refreshMock };

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
}));

describe("AppNav settings menu and theme switcher", () => {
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

  it("replaces standalone Sign out with a Settings menu that opens, closes on Escape/outside click, and shows user info", () => {
    render(<AppNav userName="Alex Rivera" userEmail="alex@example.com" />);

    expect(
      screen.queryByRole("button", { name: /Sign out/i })
    ).not.toBeInTheDocument();

    const settingsBtn = screen.getByRole("button", { name: /Settings/i });
    expect(settingsBtn).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(settingsBtn);
    expect(settingsBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Alex Rivera")).toBeInTheDocument();
    expect(screen.getByText("alex@example.com")).toBeInTheDocument();
    expect(screen.getByText(/Color Scheme/i)).toBeInTheDocument();

    // Closes on Escape
    fireEvent.keyDown(document, { key: "Escape" });
    expect(settingsBtn).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/Color Scheme/i)).not.toBeInTheDocument();

    // Reopen and close on outside click
    fireEvent.click(settingsBtn);
    expect(screen.getByText(/Color Scheme/i)).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByText(/Color Scheme/i)).not.toBeInTheDocument();
  });

  it("switches color scheme immediately and persists it to localStorage", () => {
    render(<AppNav userName="Alex" />);

    fireEvent.click(screen.getByRole("button", { name: /Settings/i }));

    const oceanBtn = screen.getByRole("button", { name: /Ocean/i });
    fireEvent.click(oceanBtn);
    expect(document.documentElement.dataset.theme).toBe("ocean");
    expect(window.localStorage.getItem("studybuddy_theme")).toBe("ocean");
    expect(oceanBtn).toHaveAttribute("aria-pressed", "true");

    const darkBtn = screen.getByRole("button", { name: /Dark/i });
    fireEvent.click(darkBtn);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem("studybuddy_theme")).toBe("dark");
    expect(darkBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("triggers POST /api/auth/logout and redirects to /auth when Sign out is clicked inside Settings", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    render(<AppNav userName="Alex" />);

    fireEvent.click(screen.getByRole("button", { name: /Settings/i }));
    fireEvent.click(screen.getByRole("button", { name: /Sign out/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/auth/logout", {
        method: "POST",
      });
      expect(pushMock).toHaveBeenCalledWith("/auth");
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });
  });
});
