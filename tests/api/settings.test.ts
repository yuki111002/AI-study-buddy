import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";

interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  googleId: string | null;
  buddyCharacter: string;
  buddyMode: string;
  buddyLanguage: string;
}

const { users, prismaMock } = vi.hoisted(() => {
  const users = new Map<string, StoredUser>();

  const prismaMock = {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string } }) => {
        if (!where.id) return null;
        return users.get(where.id) ?? null;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<StoredUser>;
        }) => {
          const existing = users.get(where.id);
          if (!existing) throw new Error("User not found");
          const updated = { ...existing, ...data };
          users.set(where.id, updated);
          return updated;
        }
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; passwordHash?: null };
          data: Partial<StoredUser>;
        }) => {
          const existing = users.get(where.id);
          if (!existing) return { count: 0 };
          if (where.passwordHash === null && existing.passwordHash !== null) {
            return { count: 0 };
          }
          users.set(where.id, { ...existing, ...data });
          return { count: 1 };
        }
      ),
    },
  };

  return { users, prismaMock };
});

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

import { GET as settingsGet, PATCH as settingsPatch } from "@/app/api/settings/route";
import { POST as setPasswordPost } from "@/app/api/auth/set-password/route";

async function authCookie(user: StoredUser) {
  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
  });
  return `${SESSION_COOKIE_NAME}=${token}`;
}

describe("settings and set-password API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    users.clear();
  });

  it("GET /api/settings requires auth and returns safe user settings without passwordHash", async () => {
    const unauth = await settingsGet(new Request("http://localhost/api/settings"));
    expect(unauth.status).toBe(401);

    const googleUser: StoredUser = {
      id: "user_google",
      email: "google@example.com",
      name: "Mina",
      passwordHash: null,
      googleId: "g_123",
      buddyCharacter: "nanay",
      buddyMode: "extreme",
      buddyLanguage: "tl",
    };
    users.set(googleUser.id, googleUser);

    const res = await settingsGet(
      new Request("http://localhost/api/settings", {
        headers: { cookie: await authCookie(googleUser) },
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({
      name: "Mina",
      email: "google@example.com",
      hasPassword: false,
      buddyCharacter: "nanay",
      buddyMode: "extreme",
      buddyLanguage: "tl",
    });
    expect(data.passwordHash).toBeUndefined();
  });

  it("PATCH /api/settings validates buddyCharacter and buddyMode with Zod and persists valid updates", async () => {
    const user: StoredUser = {
      id: "user_1",
      email: "student@example.com",
      name: "Leo",
      passwordHash: "hashed",
      googleId: null,
      buddyCharacter: "pip",
      buddyMode: "patient",
      buddyLanguage: "en",
    };
    users.set(user.id, user);
    const cookie = await authCookie(user);

    const unauth = await settingsPatch(
      new Request("http://localhost/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buddyCharacter: "tatay" }),
      })
    );
    expect(unauth.status).toBe(401);

    const badChar = await settingsPatch(
      new Request("http://localhost/api/settings", {
        method: "PATCH",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ buddyCharacter: "lolo" }),
      })
    );
    expect(badChar.status).toBe(400);

    const badMode = await settingsPatch(
      new Request("http://localhost/api/settings", {
        method: "PATCH",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ buddyMode: "chaotic" }),
      })
    );
    expect(badMode.status).toBe(400);

    const badLang = await settingsPatch(
      new Request("http://localhost/api/settings", {
        method: "PATCH",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ buddyLanguage: "fr" }),
      })
    );
    expect(badLang.status).toBe(400);

    const emptyPatch = await settingsPatch(
      new Request("http://localhost/api/settings", {
        method: "PATCH",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
    );
    expect(emptyPatch.status).toBe(400);

    const okRes = await settingsPatch(
      new Request("http://localhost/api/settings", {
        method: "PATCH",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          buddyCharacter: "tatay",
          buddyMode: "extreme",
          buddyLanguage: "tl",
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const updated = await okRes.json();
    expect(updated).toEqual({
      name: "Leo",
      email: "student@example.com",
      hasPassword: true,
      buddyCharacter: "tatay",
      buddyMode: "extreme",
      buddyLanguage: "tl",
    });
    expect(users.get(user.id)?.buddyCharacter).toBe("tatay");
    expect(users.get(user.id)?.buddyMode).toBe("extreme");
    expect(users.get(user.id)?.buddyLanguage).toBe("tl");
  });

  it("POST /api/auth/set-password allows Google-only users to set a local password and rejects short or duplicate passwords", async () => {
    const unauth = await setPasswordPost(
      new Request("http://localhost/api/auth/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "Password123!" }),
      })
    );
    expect(unauth.status).toBe(401);

    const googleUser: StoredUser = {
      id: "user_google",
      email: "google@example.com",
      name: "Mina",
      passwordHash: null,
      googleId: "g_123",
      buddyCharacter: "pip",
      buddyMode: "patient",
      buddyLanguage: "en",
    };
    users.set(googleUser.id, googleUser);
    const cookie = await authCookie(googleUser);

    const shortPw = await setPasswordPost(
      new Request("http://localhost/api/auth/set-password", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ password: "short" }),
      })
    );
    expect(shortPw.status).toBe(400);

    const okRes = await setPasswordPost(
      new Request("http://localhost/api/auth/set-password", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ password: "MyNewPassword123" }),
      })
    );
    expect(okRes.status).toBe(200);
    const okData = await okRes.json();
    expect(okData.hasPassword).toBe(true);

    const storedHash = users.get(googleUser.id)?.passwordHash;
    expect(storedHash).toBeTruthy();
    expect(storedHash).not.toBe("MyNewPassword123");
    expect(await verifyPassword("MyNewPassword123", storedHash!)).toBe(true);

    // Calling again once passwordHash is set must fail with 409
    const duplicateRes = await setPasswordPost(
      new Request("http://localhost/api/auth/set-password", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ password: "AnotherPassword123" }),
      })
    );
    expect(duplicateRes.status).toBe(409);
  });
});
