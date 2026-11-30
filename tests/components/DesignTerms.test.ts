import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { metadata, viewport } from "@/app/layout";

describe("20 Design Terms global foundations", () => {
  it("exports viewportFit: cover in RootLayout for iOS safe areas", () => {
    expect(viewport.viewportFit).toBe("cover");
  });

  it("sets StudyBuddy title and StudyBuddy-logo.jpg favicon/apple icon metadata", () => {
    expect(metadata.title).toBe("StudyBuddy");
    expect(metadata.icons).toEqual(
      expect.objectContaining({
        icon: "/StudyBuddy-logo.jpg",
        apple: "/StudyBuddy-logo.jpg",
      })
    );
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

  it("applies progressive-enhancement field-sizing, layered heading text-wrap: balance, and below-the-fold content-visibility with contain-intrinsic-size", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/globals.css"),
      "utf8"
    );
    expect(css).toContain("@supports (field-sizing: content)");
    expect(css).toContain("field-sizing: content");
    expect(css).toContain("min-block-size: 7lh");
    expect(css).toContain("max-block-size: 22lh");
    expect(css).toMatch(/@layer base\s*\{[\s\S]*?text-wrap:\s*balance;/);
    expect(css).toContain(".deferred-review-card");
    expect(css).toContain("content-visibility: auto");
    expect(css).toContain("contain-intrinsic-size:");

    const reducedBlock = css.slice(
      css.indexOf("@media (prefers-reduced-motion: reduce)")
    );
    expect(reducedBlock).not.toContain("0.01ms !important");
  });
});
