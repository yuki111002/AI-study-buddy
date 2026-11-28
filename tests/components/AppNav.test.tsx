// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppNav } from "@/components/AppNav";

describe("AppNav navigation", () => {
  it("links Settings directly to /settings without a dropdown or standalone Sign out button", () => {
    render(<AppNav userName="Alex Rivera" userEmail="alex@example.com" />);

    expect(
      screen.queryByRole("button", { name: /Sign out/i })
    ).not.toBeInTheDocument();

    const settingsLink = screen.getByRole("link", { name: /Settings/i });
    expect(settingsLink).toHaveAttribute("href", "/settings");
  });
});
