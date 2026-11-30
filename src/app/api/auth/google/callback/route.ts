import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  parseCookieValue,
  signSessionToken,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface GoogleTokenResponse {
  access_token?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

function clearOAuthCookies(response: NextResponse) {
  const expired = {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/" as const,
    maxAge: 0,
  };
  response.cookies.set("oauth_state", "", expired);
  response.cookies.set("oauth_next", "", expired);
}

function redirectWithError(origin: string, message: string) {
  const authUrl = new URL("/auth", origin);
  authUrl.searchParams.set("error", message);
  const response = NextResponse.redirect(authUrl);
  clearOAuthCookies(response);
  return response;
}

function statesMatch(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  return aBuf.length === bBuf.length && timingSafeEqual(aBuf, bBuf);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    const message =
      oauthError === "access_denied"
        ? "Google sign-in was cancelled."
        : "Google sign-in failed. Please try again.";
    return redirectWithError(url.origin, message);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieHeader = request.headers.get("cookie");
  const storedState = parseCookieValue(cookieHeader, "oauth_state");
  const storedNext = parseCookieValue(cookieHeader, "oauth_next");

  if (!code || !state || !storedState || !statesMatch(state, storedState)) {
    return redirectWithError(
      url.origin,
      "Invalid sign-in session. Please try again."
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return redirectWithError(url.origin, "Google sign-in is not configured.");
  }

  let profile: GoogleUserInfo;
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithError(
        url.origin,
        "Could not complete Google sign-in. Please try again."
      );
    }

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenData.access_token) {
      return redirectWithError(
        url.origin,
        "Could not complete Google sign-in. Please try again."
      );
    }

    const profileRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );

    if (!profileRes.ok) {
      return redirectWithError(
        url.origin,
        "Could not fetch your Google profile. Please try again."
      );
    }

    profile = (await profileRes.json()) as GoogleUserInfo;
  } catch {
    return redirectWithError(
      url.origin,
      "Google sign-in failed due to a network error. Please try again."
    );
  }

  if (!profile.sub || !profile.email) {
    return redirectWithError(
      url.origin,
      "Google did not return an email address for this account."
    );
  }

  if (profile.email_verified !== true) {
    return redirectWithError(
      url.origin,
      "Your Google email must be verified to sign in."
    );
  }

  const normalizedEmail = profile.email.trim().toLowerCase();
  const displayName = (
    profile.name?.trim() ||
    normalizedEmail.split("@")[0] ||
    "Student"
  ).slice(0, 80);

  let user = await prisma.user.findUnique({
    where: { googleId: profile.sub },
  });

  if (!user) {
    const existingByEmail = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingByEmail) {
      user = await prisma.user.update({
        where: { id: existingByEmail.id },
        data: { googleId: profile.sub },
      });
    } else {
      user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          name: displayName,
          googleId: profile.sub,
          passwordHash: null,
        },
      });
    }
  }

  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
  });

  const nextPath =
    storedNext && storedNext.startsWith("/") && !storedNext.startsWith("//")
      ? storedNext
      : "/dashboard";

  const redirectUrl = new URL(nextPath, url.origin);
  redirectUrl.searchParams.set("welcome", "1");

  const response = NextResponse.redirect(redirectUrl);
  clearOAuthCookies(response);
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
