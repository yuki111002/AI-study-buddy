import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("project scaffold smoke check", () => {
  it("contains Prisma schema with required models", () => {
    const schema = fs.readFileSync(
      path.resolve(process.cwd(), "prisma/schema.prisma"),
      "utf8"
    );
    for (const model of [
      "model User",
      "model StudyDeck",
      "model Question",
      "model QuizSession",
      "model QuestionAttempt",
    ]) {
      expect(schema).toContain(model);
    }
    expect(schema).toContain('url       = env("DATABASE_URL")');
    expect(schema).toContain('directUrl = env("DATABASE_URL_UNPOOLED")');
  });
});
