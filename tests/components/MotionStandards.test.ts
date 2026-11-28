import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("globals.css motion standards", () => {
  const css = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/globals.css"),
    "utf8"
  );

  it("defines crisp ease-out enter (250ms), 20% shorter exit (200ms), modal in/out (200ms/160ms), and 30ms stagger tokens", () => {
    expect(css).toContain("--motion-enter: 250ms");
    expect(css).toContain("--motion-exit: 200ms");
    expect(css).toContain("--motion-modal-in: 200ms");
    expect(css).toContain("--motion-modal-out: 160ms");
    expect(css).toContain("--motion-stagger: 30ms");
    expect(css).toContain("animation-delay: calc(var(--stagger-index, 0) * var(--motion-stagger))");
  });

  it("defines scale(0.95) modal/bubble enter and exit keyframes, single-run success-pulse, and scale+opacity+blur icon crossfade", () => {
    expect(css).toContain("scale(0.95)");
    expect(css).toContain(".animate-modal-out");
    expect(css).toContain(".animate-bubble-out");
    expect(css).toContain("@keyframes success-pulse");
    expect(css).toMatch(/\.animate-success-pulse\s*\{[^}]*1;/);
    expect(css).not.toMatch(/\.animate-success-pulse\s*\{[^}]*infinite/);
    expect(css).toContain(".icon-crossfade-layer");
    expect(css).toContain("blur(");
  });

  it("disables motion cleanly under prefers-reduced-motion: reduce", () => {
    const reducedBlock = css.slice(
      css.indexOf("@media (prefers-reduced-motion: reduce)")
    );
    expect(reducedBlock).toContain(".animate-list-item");
    expect(reducedBlock).toContain(".animate-modal-out");
    expect(reducedBlock).toContain(".animate-success-pulse");
    expect(reducedBlock).toContain(".animate-error-shake");
    expect(reducedBlock).toContain(".icon-crossfade-layer");
  });

  it("uses custom cubic-bezier curves, 0.3->1 2px-blur icon swaps, error-shake, and theme-changing guard", () => {
    expect(css).toContain("cubic-bezier(0.32, 0.72, 0, 1)");
    expect(css).toContain("cubic-bezier(0.77, 0, 0.175, 1)");
    expect(css).toContain("scale(0.3)");
    expect(css).toContain("blur(2px)");
    expect(css).toContain("@keyframes error-shake");
    expect(css).toMatch(/\.animate-error-shake\s*\{[^}]*360ms[^}]*1;/);
    expect(css).toContain(".theme-changing");
  });

  it("releases page-enter transform after completion so template.tsx never traps fixed elements", () => {
    expect(css).toMatch(/\.animate-page-enter\s*\{[^}]*backwards;/);
    expect(css).toMatch(/@keyframes page-enter[\s\S]*?transform:\s*none;/);
  });
});
