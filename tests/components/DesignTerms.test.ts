import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { viewport } from "@/app/layout";

describe("20 Design Terms global foundations", () => {
  it("exports viewportFit: cover in RootLayout for iOS safe areas", () => {
    expect(viewport.viewportFit).toBe("cover");
  });

  it("enables font-kerning: normal in globals.css", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/globals.css"),
      "utf8"
    );
    expect(css).toContain("font-kerning: normal");
  });

  it("defines theme-aware semantic success and destructive surface tokens across light and dark modes", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/globals.css"),
      "utf8"
    );
    expect(css).toContain("--color-success:");
    expect(css).toContain("--color-success-surface:");
    expect(css).toContain("--color-destructive-surface:");

    const darkBlock = css.slice(css.indexOf('[data-theme="dark"]'));
    expect(darkBlock).toContain("--color-success:");
    expect(darkBlock).toContain("--color-success-surface:");
    expect(darkBlock).toContain("--color-destructive-surface:");
  });
});
