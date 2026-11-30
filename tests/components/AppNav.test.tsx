// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

let mockPathname = "/dashboard";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

import { AppNav } from "@/components/AppNav";

describe("AppNav navigation", () => {
  beforeEach(() => {
    mockPathname = "/dashboard";
  });

  it("links Settings directly to /settings without a dropdown or standalone Sign out button", () => {
    render(<AppNav userName="Alex Rivera" userEmail="alex@example.com" />);

    expect(
      screen.queryByRole("button", { name: /Sign out/i })
    ).not.toBeInTheDocument();

    const settingsLink = screen.getByRole("link", { name: /Settings/i });
    expect(settingsLink).toHaveAttribute("href", "/settings");
  });

  it("renders a floating rounded navbar, highlights the active route, and uses icon-only 44px targets on mobile", () => {
    mockPathname = "/settings";
    render(<AppNav />);

    const header = screen.getByRole("banner");
    expect(header.className).toContain("rounded-2xl");
    expect(header.className).toContain("backdrop-blur-md");

    const brandLogo = header.querySelector('img[src="/StudyBuddy-logo.jpg"]');
    expect(brandLogo).toBeInTheDocument();
    expect(brandLogo?.className).toContain("rounded-lg");
    expect(brandLogo?.className).toContain("w-7");
    expect(brandLogo?.className).toContain("h-7");
    expect(brandLogo?.className).toContain("object-cover");

    const settingsLink = screen.getByRole("link", { name: /Settings/i });
    expect(settingsLink).toHaveAttribute("aria-current", "page");
    expect(settingsLink.className).toContain("bg-primary/10");
    expect(settingsLink.className).toContain("text-primary");
    expect(settingsLink.className).toContain("min-h-11");
    expect(settingsLink.className).toContain("min-w-11");

    const dashboardLink = screen.getByRole("link", { name: /Dashboard/i });
    expect(dashboardLink).not.toHaveAttribute("aria-current");
    expect(dashboardLink.className).toContain("min-h-11");
    expect(dashboardLink.className).toContain("min-w-11");

    const newQuizLink = screen.getByRole("link", { name: /New Quiz/i });
    expect(newQuizLink.className).toContain("min-h-11");
    expect(newQuizLink.className).toContain("min-w-11");
    expect(newQuizLink.querySelector("span")?.className).toContain("hidden");
    expect(newQuizLink.querySelector("span")?.className).toContain("sm:inline");
  });
});
