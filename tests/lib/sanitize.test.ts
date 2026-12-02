import { describe, expect, it } from "vitest";
import { sanitizePlainText } from "@/lib/sanitize";

describe("sanitizePlainText (script in name & untrusted text)", () => {
  it("strips script and style blocks including inner code", () => {
    expect(
      sanitizePlainText('<script>alert("xss")</script>Mikaela', 80)
    ).toBe("Mikaela");
    expect(
      sanitizePlainText("<style>body{display:none}</style>Bio 101", 120)
    ).toBe("Bio 101");
    expect(sanitizePlainText("<script>alert(1)</script>", 80)).toBe("");
  });

  it("strips arbitrary HTML tags and event-handler payloads", () => {
    expect(
      sanitizePlainText('<img src=x onerror="alert(1)">Alex <b>Cruz</b>', 80)
    ).toBe("Alex Cruz");
  });

  it("strips ASCII control characters and Unicode BiDi override characters", () => {
    expect(sanitizePlainText("Alice\u0000\u0007\u202EevE", 80)).toBe(
      "AliceevE"
    );
  });

  it("collapses whitespace and enforces maxLength", () => {
    expect(sanitizePlainText("  Cell   Biology \n Notes  ", 12)).toBe(
      "Cell Biology"
    );
  });
});
