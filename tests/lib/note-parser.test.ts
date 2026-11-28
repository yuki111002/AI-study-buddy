import { describe, expect, it, vi } from "vitest";

vi.mock("unpdf", () => ({
  extractText: vi.fn(async () => ({
    text: "Mitochondria generate most of the cell's supply of ATP.",
  })),
}));

import {
  MAX_STUDY_TEXT_CHARS,
  MAX_UPLOAD_BYTES,
  extractStudyText,
} from "@/lib/note-parser";

describe("in-memory note parser", () => {
  it("returns trimmed study notes when no file is provided", async () => {
    const text = await extractStudyText({
      notes: "   Photosynthesis converts light into chemical energy.   ",
    });
    expect(text).toBe("Photosynthesis converts light into chemical energy.");
  });

  it("decodes .txt uploads in memory", async () => {
    const bytes = new TextEncoder().encode("TCP guarantees ordered delivery.");
    const text = await extractStudyText({
      file: { name: "networking.txt", bytes, type: "text/plain" },
    });
    expect(text).toBe("TCP guarantees ordered delivery.");
  });

  it("extracts text from .pdf uploads in memory via unpdf", async () => {
    const bytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
    const text = await extractStudyText({
      file: { name: "bio.pdf", bytes, type: "application/pdf" },
    });
    expect(text).toContain("Mitochondria");
  });

  it("rejects files larger than 4 MB (Vercel serverless safe limit)", async () => {
    expect(MAX_UPLOAD_BYTES).toBe(4 * 1024 * 1024);
    const oversized = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    await expect(
      extractStudyText({
        file: { name: "huge.txt", bytes: oversized, type: "text/plain" },
      })
    ).rejects.toThrow(/4 MB/i);
  });

  it("rejects unsupported file extensions", async () => {
    await expect(
      extractStudyText({
        file: {
          name: "image.png",
          bytes: new Uint8Array([1, 2, 3]),
          type: "image/png",
        },
      })
    ).rejects.toThrow(/\.txt or \.pdf/i);
  });

  it("rejects empty notes when no file is supplied", async () => {
    await expect(extractStudyText({ notes: "   " })).rejects.toThrow(
      /provide study notes/i
    );
  });

  it("cleanly trims extracted study text to the 8,000-character token budget", async () => {
    expect(MAX_STUDY_TEXT_CHARS).toBe(8000);
    const longNotes = ("Mitochondria generate ATP for cellular energy. ".repeat(300));
    const text = await extractStudyText({ notes: longNotes });
    expect(text.length).toBeLessThanOrEqual(8000);
    expect(text.length).toBeGreaterThan(7900);
    expect(text.endsWith(" ")).toBe(false);
  });
});
