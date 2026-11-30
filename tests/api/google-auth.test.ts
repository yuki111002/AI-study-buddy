import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  googleId: string | null;
}

const usersByEmail = new Map<string, StoredUser>();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { email?: string; id?: string; googleId?: string };
        }) => {
          if (where.email) return usersByEmail.get(where.email) ?? null;
          if (where.googleId) {
            for (const user of usersByEmail.values()) {
              if (user.googleId === where.googleId) return user;
            }
          }
          if (where.id) {
            for (const user of usersByEmail.values()) {
              if (user.id === where.id) return user;
            }
          }
          return null;
        }
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            email: string;
            name: string;
            passwordHash?: string | null;
            googleId?: string | null;
          };
        }) => {
          const user: StoredUser = {
            id: `user_${usersByEmail.size + 1}`,
            email: data.email,
            name: data.name,
            passwordHash: data.passwordHash ?? null,
            googleId: data.googleId ?? null,
          };
          usersByEmail.set(user.email, user);
          return user;
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { googleId?: string | null; name?: string };
        }) => {
          for (const [email, user] of usersByEmail.entries()) {
            if (user.id === where.id) {
              const updated: StoredUser = { ...user, ...data };
              usersByEmail.set(email, updated);
              return updated;
            }
          }
          throw new Error("User not found");
        }
      ),
    },
  },
}));

import { GET as googleStartGet } from "@/app/api/auth/google/route";
import { GET as googleCallbackGet } from "@/app/api/auth/google/callback/route";

function getSetCookies(res: Response): string[] {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof headers.getSetCookie === "function") {
    return headers.getSetCookie();
  }
  const single = res.headers.get("set-cookie");
  return single ? [single] : [];
}

function extractCookieValue(cookies: string[], name: string): string | null {
  for (const cookie of cookies) {
    const first = cookie.split(";")[0] ?? "";
    const idx = first.indexOf("=");
    if (idx !== -1 && first.slice(0, idx).trim() === name) {
      return decodeURIComponent(first.slice(idx + 1).trim());
    }
  }
  return null;
}

describe("Google OAuth API routes", () => {
  const originalClientId = process.env.GOOGLE_CLIENT_ID;
  const originalClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  beforeEach(() => {
    usersByEmail.clear();
    process.env.GOOGLE_CLIENT_ID = "test-google-client-id";
    process.env.GOOGLE_CLIENT_SECRET = "test-google-client-secret";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = originalClientId;
    if (originalClientSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = originalClientSecret;
  });

  describe("GET /api/auth/google", () => {
    it("sets oauth_state and safe oauth_next HTTP-only cookies and redirects to Google consent", async () => {
      const req = new Request(
        "http://localhost:3000/api/auth/google?next=%2Fcreate"
      );
      const res = await googleStartGet(req);

      expect(res.status).toBe(307);
      const location = res.headers.get("location") ?? "";
      const redirectUrl = new URL(location);
      expect(redirectUrl.origin + redirectUrl.pathname).toBe(
        "https://accounts.google.com/o/oauth2/v2/auth"
      );
      expect(redirectUrl.searchParams.get("client_id")).toBe(
        "test-google-client-id"
      );
      expect(redirectUrl.searchParams.get("redirect_uri")).toBe(
        "http://localhost:3000/api/auth/google/callback"
      );
      expect(redirectUrl.searchParams.get("response_type")).toBe("code");
      expect(redirectUrl.searchParams.get("scope")).toContain("email");

      const stateParam = redirectUrl.searchParams.get("state");
      expect(stateParam).toBeTruthy();

      const setCookies = getSetCookies(res);
      const stateCookie = setCookies.find((c) => c.startsWith("oauth_state="));
      expect(stateCookie).toBeDefined();
      expect(stateCookie?.toLowerCase()).toContain("httponly");
      expect(extractCookieValue(setCookies, "oauth_state")).toBe(stateParam);

      const nextCookie = setCookies.find((c) => c.startsWith("oauth_next="));
      expect(nextCookie?.toLowerCase()).toContain("httponly");
      expect(extractCookieValue(setCookies, "oauth_next")).toBe("/create");
    });

    it("ignores unsafe external next URLs", async () => {
      const req = new Request(
        "https://studybuddy.vercel.app/api/auth/google?next=//evil.example/phish"
      );
      const res = await googleStartGet(req);

      expect(res.status).toBe(307);
      const location = res.headers.get("location") ?? "";
      expect(new URL(location).searchParams.get("redirect_uri")).toBe(
        "https://studybuddy.vercel.app/api/auth/google/callback"
      );

      const setCookies = getSetCookies(res);
      expect(extractCookieValue(setCookies, "oauth_next")).not.toBe(
        "//evil.example/phish"
      );
    });

    it("redirects back to /auth with error when GOOGLE_CLIENT_ID is missing", async () => {
      delete process.env.GOOGLE_CLIENT_ID;
      const res = await googleStartGet(
        new Request("http://localhost:3000/api/auth/google")
      );

      expect(res.status).toBe(307);
      const location = new URL(res.headers.get("location") ?? "");
      expect(location.pathname).toBe("/auth");
      expect(location.searchParams.get("error")).toMatch(/google/i);
    });
  });

  describe("GET /api/auth/google/callback", () => {
    it("redirects to /auth with error when state does not match cookie", async () => {
      const req = new Request(
        "http://localhost:3000/api/auth/google/callback?code=abc&state=wrong-state",
        { headers: { cookie: "oauth_state=expected-state" } }
      );
      const res = await googleCallbackGet(req);

      expect(res.status).toBe(307);
      const location = new URL(res.headers.get("location") ?? "");
      expect(location.pathname).toBe("/auth");
      expect(location.searchParams.get("error")).toBeTruthy();
    });

    it("redirects cleanly to /auth when user cancels Google consent", async () => {
      const req = new Request(
        "http://localhost:3000/api/auth/google/callback?error=access_denied",
        { headers: { cookie: "oauth_state=expected-state" } }
      );
      const res = await googleCallbackGet(req);

      expect(res.status).toBe(307);
      const location = new URL(res.headers.get("location") ?? "");
      expect(location.pathname).toBe("/auth");
      expect(location.searchParams.get("error")).toMatch(/cancel/i);
    });

    it("exchanges code, creates a new user, sets JWT session cookie, and redirects to oauth_next", async () => {
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ access_token: "google-access-token" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              sub: "google-sub-999",
              email: "New.Student@School.edu",
              email_verified: true,
              name: "New Student",
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }
          )
        );

      const req = new Request(
        "http://localhost:3000/api/auth/google/callback?code=auth-code-123&state=valid-state",
        {
          headers: {
            cookie: "oauth_state=valid-state; oauth_next=%2Fcreate",
          },
        }
      );

      const res = await googleCallbackGet(req);

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[0]?.[0]).toBe(
        "https://oauth2.googleapis.com/token"
      );
      expect(fetchMock.mock.calls[1]?.[0]).toBe(
        "https://www.googleapis.com/oauth2/v3/userinfo"
      );

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        "http://localhost:3000/create?welcome=1"
      );

      const created = usersByEmail.get("new.student@school.edu");
      expect(created).toBeDefined();
      expect(created?.googleId).toBe("google-sub-999");
      expect(created?.passwordHash).toBeNull();

      const setCookies = getSetCookies(res);
      const sessionCookie = setCookies.find((c) =>
        c.startsWith(`${SESSION_COOKIE_NAME}=`)
      );
      expect(sessionCookie).toContain("Max-Age=604800");
      const sessionToken = extractCookieValue(setCookies, SESSION_COOKIE_NAME);
      expect(sessionToken).toBeTruthy();
      const payload = await verifySessionToken(sessionToken ?? "");
      expect(payload).toEqual({
        userId: created?.id,
        email: "new.student@school.edu",
        name: "New Student",
      });
    });

    it("links googleId to an existing email/password account without creating a duplicate", async () => {
      usersByEmail.set("existing@school.edu", {
        id: "user_existing_1",
        email: "existing@school.edu",
        name: "Existing User",
        passwordHash: "hashed-password",
        googleId: null,
      });

      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ access_token: "token-2" }), {
            status: 200,
          })
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              sub: "google-sub-link-42",
              email: "existing@school.edu",
              email_verified: true,
              name: "Existing User",
            }),
            { status: 200 }
          )
        );

      const req = new Request(
        "http://localhost:3000/api/auth/google/callback?code=code-2&state=st-2",
        { headers: { cookie: "oauth_state=st-2" } }
      );
      const res = await googleCallbackGet(req);

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        "http://localhost:3000/dashboard?welcome=1"
      );
      expect(usersByEmail.size).toBe(1);
      expect(usersByEmail.get("existing@school.edu")?.googleId).toBe(
        "google-sub-link-42"
      );
      expect(usersByEmail.get("existing@school.edu")?.passwordHash).toBe(
        "hashed-password"
      );
    });

    it("rejects unverified Google email addresses", async () => {
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ access_token: "token-3" }), {
            status: 200,
          })
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              sub: "google-sub-unverified",
              email: "unverified@school.edu",
              email_verified: false,
              name: "Unverified",
            }),
            { status: 200 }
          )
        );

      const req = new Request(
        "http://localhost:3000/api/auth/google/callback?code=code-3&state=st-3",
        { headers: { cookie: "oauth_state=st-3" } }
      );
      const res = await googleCallbackGet(req);

      expect(res.status).toBe(307);
      const location = new URL(res.headers.get("location") ?? "");
      expect(location.pathname).toBe("/auth");
      expect(location.searchParams.get("error")).toMatch(/verified/i);
      expect(usersByEmail.size).toBe(0);
    });
  });
});
