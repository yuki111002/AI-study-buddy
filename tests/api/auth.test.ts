import { beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME } from "@/lib/auth";

interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  googleId?: string | null;
}

const users = new Map<string, StoredUser>();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { email?: string; id?: string } }) => {
        if (where.email) return users.get(where.email) ?? null;
        if (where.id) {
          for (const u of users.values()) {
            if (u.id === where.id) return u;
          }
        }
        return null;
      }),
      create: vi.fn(
        async ({
          data,
        }: {
          data: { email: string; name: string; passwordHash?: string | null; googleId?: string | null };
        }) => {
          const user: StoredUser = {
            id: `user_${users.size + 1}`,
            email: data.email,
            name: data.name,
            passwordHash: data.passwordHash ?? null,
            googleId: data.googleId ?? null,
          };
          users.set(user.email, user);
          return user;
        }
      ),
    },
  },
}));

import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";

describe("auth API routes", () => {
  beforeEach(() => {
    users.clear();
  });

  it("rejects registration with short password or invalid email", async () => {
    const req = new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Sam", email: "bad-email", password: "123" }),
    });
    const res = await registerPost(req);
    expect(res.status).toBe(400);
  });

  it("registers a new user, sets HTTP-only JWT cookie, and rejects duplicates", async () => {
    const body = JSON.stringify({
      name: "Sam Student",
      email: "Sam@Example.com",
      password: "Password123!",
    });

    const res = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      })
    );
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.user.email).toBe("sam@example.com");
    expect(data.user.passwordHash).toBeUndefined();

    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie).toContain("Max-Age=604800");

    const dup = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      })
    );
    expect(dup.status).toBe(409);
  });

  it("logs in with valid credentials, rejects wrong password, verifies /me, and clears on logout", async () => {
    await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Maya",
          email: "maya@example.com",
          password: "StudyHard99!",
        }),
      })
    );

    const badLogin = await loginPost(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "maya@example.com",
          password: "WrongPassword",
        }),
      })
    );
    expect(badLogin.status).toBe(401);

    const okLogin = await loginPost(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "maya@example.com",
          password: "StudyHard99!",
        }),
      })
    );
    expect(okLogin.status).toBe(200);
    const loginSetCookie = okLogin.headers.get("set-cookie") ?? "";
    expect(loginSetCookie).toContain("Max-Age=604800");
    const cookieHeader = loginSetCookie.split(";")[0];

    const meUnauth = await meGet(new Request("http://localhost/api/auth/me"));
    expect(meUnauth.status).toBe(401);

    const meAuth = await meGet(
      new Request("http://localhost/api/auth/me", {
        headers: { cookie: cookieHeader },
      })
    );
    expect(meAuth.status).toBe(200);
    const meData = await meAuth.json();
    expect(meData.user.email).toBe("maya@example.com");

    const logoutRes = await logoutPost();
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("returns 400 when a Google-only user (passwordHash === null) attempts password login", async () => {
    users.set("googleuser@example.com", {
      id: "user_google_1",
      email: "googleuser@example.com",
      name: "Google Learner",
      passwordHash: null,
      googleId: "google-sub-123",
    });

    const res = await loginPost(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "googleuser@example.com",
          password: "SomePassword123!",
        }),
      })
    );

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/google/i);
  });

  it("sanitizes script/HTML tags out of registration names and rejects script-only names", async () => {
    const scriptOnly = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "<script>alert(1)</script>",
          email: "xss@example.com",
          password: "Password123!",
        }),
      })
    );
    expect(scriptOnly.status).toBe(400);

    const mixed = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: '<img src=x onerror="alert(1)">Mikaela',
          email: "mikaela@example.com",
          password: "Password123!",
        }),
      })
    );
    expect(mixed.status).toBe(201);
    const data = await mixed.json();
    expect(data.user.name).toBe("Mikaela");
  });

  it("returns 409 instead of 500 when concurrent duplicate registrations hit P2002", async () => {
    const { prisma } = await import("@/lib/prisma");
    vi.mocked(prisma.user.create).mockRejectedValueOnce(
      Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
    );

    const res = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Race User",
          email: "race@example.com",
          password: "Password123!",
        }),
      })
    );
    expect(res.status).toBe(409);
  });
});
