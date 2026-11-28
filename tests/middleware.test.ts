import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { middleware } from "@/middleware";

describe("route protection middleware", () => {
  it("redirects unauthenticated visitors on protected routes to /auth", async () => {
    for (const path of [
      "/dashboard",
      "/create",
      "/decks",
      "/attempts",
      "/quiz/sess_123",
      "/results/sess_123",
      "/settings",
    ]) {
      const req = new NextRequest(`http://localhost:3000${path}`);
      const res = await middleware(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain(
        `/auth?next=${encodeURIComponent(path)}`
      );
    }
  });

  it("allows authenticated visitors with valid JWT cookie onto protected routes", async () => {
    const token = await signSessionToken({
      userId: "user_1",
      email: "student@example.com",
      name: "Sam",
    });
    const req = new NextRequest("http://localhost:3000/dashboard", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const res = await middleware(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("leaves public pages accessible without auth", async () => {
    const req = new NextRequest("http://localhost:3000/");
    const res = await middleware(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });
});
