// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

let mockParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => mockParams,
}));

import AuthPage from "@/app/auth/page";

describe("AuthPage Google OAuth UI", () => {
  beforeEach(() => {
    mockParams = new URLSearchParams();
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
});
