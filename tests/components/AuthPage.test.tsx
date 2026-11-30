// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let mockParams = new URLSearchParams();
const pushMock = vi.fn();
const refreshMock = vi.fn();
const prefetchMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
    prefetch: prefetchMock,
  }),
  useSearchParams: () => mockParams,
}));

import AuthPage from "@/app/auth/page";

describe("AuthPage Google OAuth UI", () => {
  beforeEach(() => {
    mockParams = new URLSearchParams();
    pushMock.mockReset();
    refreshMock.mockReset();
    prefetchMock.mockReset();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders a Continue with Google link forwarding safe next path", () => {
    mockParams = new URLSearchParams("next=/create");
    render(<AuthPage />);

    const googleLink = screen.getByRole("link", {
      name: /continue with google/i,
    });
    expect(googleLink).toHaveAttribute(
      "href",
      "/api/auth/google?next=%2Fcreate"
    );
  });

  it("renders Continue with Google link to /api/auth/google without next when absent", () => {
    render(<AuthPage />);

    const googleLink = screen.getByRole("link", {
      name: /continue with google/i,
    });
    expect(googleLink).toHaveAttribute("href", "/api/auth/google");
  });

  it("displays ?error= query parameter inside the form alert", () => {
    mockParams = new URLSearchParams(
      "error=Google+sign-in+was+cancelled."
    );
    render(<AuthPage />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Google sign-in was cancelled.");
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute(
      "data-mood",
      "annoyed"
    );
  });

  it("renders the Q00 study-sheet doorway, reacts with Pip mood across login/register modes, and avoids generic greeting/placeholder slop", () => {
    const { container } = render(<AuthPage />);

    expect(container.firstElementChild?.className).toContain("overflow-x-clip");
    expect(container.querySelector("main")?.className).toContain(
      "env(safe-area-inset-bottom)"
    );
    expect(screen.getByText("Q00 / 10")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /sign in to your decks/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/welcome back/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute(
      "data-mood",
      "chill"
    );

    const submitBtn = screen.getByRole("button", { name: /^sign in$/i });
    expect(submitBtn.className).toContain("active:scale-[0.97]");
    expect(submitBtn.className).toContain("duration-150");

    const googleLink = screen.getByRole("link", {
      name: /continue with google/i,
    });
    expect(googleLink.className).toContain("active:scale-[0.97]");

    // Toggle to Create account mode
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(
      screen.getByRole("heading", { name: /start your first deck/i })
    ).toBeInTheDocument();
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute(
      "data-mood",
      "happy"
    );
    const nameInput = screen.getByLabelText(/^name$/i);
    expect(nameInput).not.toHaveAttribute("placeholder", "Alex Rivera");
  });

  it("respects ?mode=register and toggles password visibility inside the password field", () => {
    mockParams = new URLSearchParams("mode=register");
    render(<AuthPage />);

    expect(
      screen.getByRole("heading", { name: /start your first deck/i })
    ).toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute("type", "password");

    const emailInput = screen.getByLabelText(/^email$/i);
    expect(emailInput).toHaveAttribute("type", "email");
    expect(emailInput).toHaveAttribute("inputmode", "email");
    expect(emailInput).toHaveAttribute("autocomplete", "email");

    fireEvent.click(screen.getByRole("button", { name: /show password/i }));
    expect(passwordInput).toHaveAttribute("type", "text");

    fireEvent.click(screen.getByRole("button", { name: /hide password/i }));
    expect(passwordInput).toHaveAttribute("type", "password");
  });

  it("shows BookOpeningOverlay and prefetches /dashboard only after successful sign-in, then navigates after ~550ms", async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<AuthPage />);

    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: "student@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "StudyPass123!" },
    });
    await act(async () => {
      fireEvent.submit(
        screen.getByRole("button", { name: /^sign in$/i }).closest("form")!
      );
    });

    expect(screen.getByTestId("book-opening-overlay")).toBeInTheDocument();
    expect(prefetchMock).toHaveBeenCalledWith("/dashboard");
    expect(pushMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(560);
    });
    expect(pushMock).toHaveBeenCalledWith("/dashboard");
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it("uses noValidate, floats Pip's bubble to the right on md+, starts a 60s sessionStorage cooldown at 5/5 tries, and resets when countdown finishes", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "Invalid email or password." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );

    const { container, unmount } = render(<AuthPage />);
    const form = container.querySelector("form")!;
    expect(form).toHaveAttribute("novalidate");

    const emailInput = screen.getByLabelText(/^email$/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(emailInput).toHaveAttribute("aria-invalid", "false");

    const meter = screen.getByTestId("auth-try-meter");
    expect(meter.children).toHaveLength(5);
    expect(meter).toHaveAttribute("data-tries", "0");
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute("data-mood", "chill");

    // 1st failed try: invalid email (missing @) caught in JS, moves focus + sets aria-invalid="true"
    fireEvent.change(emailInput, { target: { value: "not-an-email" } });
    fireEvent.change(passwordInput, { target: { value: "pass1234" } });
    fireEvent.submit(form);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(meter).toHaveAttribute("data-tries", "1");
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(document.activeElement).toBe(emailInput);

    const bubble = screen.getByTestId("pip-error-bubble");
    expect(bubble.className).toContain("md:absolute");
    expect(bubble.className).toContain("md:left-[calc(100%+14px)]");
    expect(bubble).toHaveTextContent(/@|valid email/i);
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute("data-mood", "annoyed");

    // 2nd failed try: empty password -> still annoyed
    fireEvent.change(emailInput, { target: { value: "student@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "" } });
    fireEvent.submit(form);
    expect(meter).toHaveAttribute("data-tries", "2");
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute("data-mood", "annoyed");

    // 3rd & 4th failed tries: 401 server errors -> stressed
    fireEvent.change(passwordInput, { target: { value: "wrongpass" } });
    await act(async () => {
      fireEvent.submit(form);
    });
    expect(meter).toHaveAttribute("data-tries", "3");
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute("data-mood", "stressed");

    await act(async () => {
      fireEvent.submit(form);
    });
    expect(meter).toHaveAttribute("data-tries", "4");
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute("data-mood", "stressed");

    // 5th failed try: triggers 60-second cooldown persisted in sessionStorage
    await act(async () => {
      fireEvent.submit(form);
    });
    expect(meter).toHaveAttribute("data-tries", "5");
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute("data-mood", "frustrated");
    expect(window.sessionStorage.getItem("studybuddy_auth_cooldown_until")).toBeTruthy();

    const submitBtn = screen.getByRole("button", { name: /sign in|wait/i });
    expect(submitBtn).toBeDisabled();
    expect(screen.getByTestId("pip-error-bubble")).toHaveTextContent(/1:00|0:59/);

    // Tick 1 second -> shows highlighted 0:59 pill
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    const timerPill = screen.getByTestId("cooldown-timer-pill");
    expect(timerPill).toHaveTextContent("0:59");
    expect(timerPill.className).toContain("bg-red-600");
    expect(timerPill.className).toContain("text-white");
    expect(timerPill.className).not.toContain("dark:text-red-200");
    expect(timerPill.className).toContain("tabular-nums");
    expect(screen.queryByTestId("book-opening-overlay")).not.toBeInTheDocument();

    // Persists across remount / refresh
    unmount();
    render(<AuthPage />);
    expect(screen.getByTestId("auth-try-meter")).toHaveAttribute("data-tries", "5");
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute("data-mood", "frustrated");
    expect(screen.getByTestId("pip-error-bubble")).toHaveTextContent("0:59");

    // Advance remaining 59 seconds -> clears cooldown and resets meter to 0/5
    await act(async () => {
      vi.advanceTimersByTime(59000);
    });
    expect(screen.getByTestId("auth-try-meter")).toHaveAttribute("data-tries", "0");
    expect(screen.queryByTestId("pip-error-bubble")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^sign in$/i })).not.toBeDisabled();
    expect(window.sessionStorage.getItem("studybuddy_auth_cooldown_until")).toBeNull();
  });
});
