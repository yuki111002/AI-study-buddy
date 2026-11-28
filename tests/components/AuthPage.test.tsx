// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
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
  });
});
