import { describe, expect, it } from "vitest";
import { SignJWT, decodeJwt } from "jose";
import {
  SESSION_COOKIE_NAME,
  getRequestUser,
  getSessionCookieOptions,
  hashPassword,
  parseCookieValue,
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

  it("rejects wrong-secret, expired, and unsigned (alg: none) tokens", async () => {
    const wrongSecret = await new SignJWT({
      userId: "u1",
      email: "a@b.com",
      name: "A",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("completely-different-secret-key-1234"));

    const expired = await new SignJWT({
      userId: "u1",
      email: "a@b.com",
      name: "A",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(
        new TextEncoder().encode("dev-only-study-buddy-jwt-secret-change-me")
      );

    const unsignedHeader = Buffer.from(
      JSON.stringify({ alg: "none", typ: "JWT" })
    ).toString("base64url");
    const unsignedPayload = Buffer.from(
      JSON.stringify({ userId: "u1", email: "a@b.com", name: "A" })
    ).toString("base64url");
    const unsigned = `${unsignedHeader}.${unsignedPayload}.`;

    expect(await verifySessionToken(wrongSecret)).toBeNull();
    expect(await verifySessionToken(expired)).toBeNull();
    expect(await verifySessionToken(unsigned)).toBeNull();
  });

  it("returns null instead of throwing URIError on malformed cookie encoding", async () => {
    expect(parseCookieValue(`${SESSION_COOKIE_NAME}=%ZZbad`, SESSION_COOKIE_NAME)).toBeNull();
    const user = await getRequestUser(
      new Request("http://localhost/api/auth/me", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=%E0%A4%A` },
      })
    );
    expect(user).toBeNull();
  });

  it("issues 7-day persistent HTTP-only cookie options and 7-day JWT expiration", async () => {
    const SEVEN_DAYS_SECONDS = 60 * 60 * 24 * 7;
    const opts = getSessionCookieOptions();
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/");
    expect(opts.maxAge).toBe(SEVEN_DAYS_SECONDS);

    const token = await signSessionToken({
      userId: "user_7d",
      email: "daily@example.com",
      name: "Daily Learner",
    });
    const decoded = decodeJwt(token);
    expect(typeof decoded.iat).toBe("number");
    expect(typeof decoded.exp).toBe("number");
    expect((decoded.exp ?? 0) - (decoded.iat ?? 0)).toBe(SEVEN_DAYS_SECONDS);
  });
});
