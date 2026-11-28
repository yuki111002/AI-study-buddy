import { describe, expect, it } from "vitest";
import {
  SESSION_COOKIE_NAME,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth";

describe("auth helpers", () => {
  it("hashes and verifies passwords with bcryptjs", async () => {
    const hash = await hashPassword("Sup3rS3cret!");
    expect(hash).not.toBe("Sup3rS3cret!");
    expect(await verifyPassword("Sup3rS3cret!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("signs and verifies JWT session tokens", async () => {
    const token = await signSessionToken({
      userId: "user_123",
      email: "student@example.com",
      name: "Alex",
    });

    expect(SESSION_COOKIE_NAME).toBe("studybuddy_session");
    const payload = await verifySessionToken(token);
    expect(payload).toEqual({
      userId: "user_123",
      email: "student@example.com",
      name: "Alex",
    });
  });

  it("returns null for empty or tampered JWT tokens", async () => {
    const valid = await signSessionToken({
      userId: "user_123",
      email: "student@example.com",
      name: "Alex",
    });
    const tampered = `${valid.slice(0, -4)}xxxx`;

    expect(await verifySessionToken("")).toBeNull();
    expect(await verifySessionToken("not-a-jwt")).toBeNull();
    expect(await verifySessionToken(tampered)).toBeNull();
  });
});
