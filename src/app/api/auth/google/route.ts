import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

const OAUTH_COOKIE_TTL_SECONDS = 60 * 10;

function getOAuthCookieOptions(maxAge = OAUTH_COOKIE_TTL_SECONDS) {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/" as const,
    maxAge,
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    const authUrl = new URL("/auth", url.origin);
    authUrl.searchParams.set("error", "Google sign-in is not configured.");
    return NextResponse.redirect(authUrl);
  }

  const state = randomBytes(32).toString("hex");
  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", clientId);
  googleAuthUrl.searchParams.set(
    "redirect_uri",
    `${url.origin}/api/auth/google/callback`
  );
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("state", state);
  googleAuthUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(googleAuthUrl);
  response.cookies.set("oauth_state", state, getOAuthCookieOptions());

  const rawNext = url.searchParams.get("next");
  if (rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")) {
    response.cookies.set("oauth_next", rawNext, getOAuthCookieOptions());
  } else {
    response.cookies.set("oauth_next", "", getOAuthCookieOptions(0));
  }

  return response;
}
