import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/create",
  "/decks",
  "/attempts",
  "/quiz",
  "/results",
  "/settings",
];

const GUEST_ONLY_PATHS = ["/", "/auth"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value ?? "";

  if (GUEST_ONLY_PATHS.includes(pathname)) {
    if (token && (await verifySessionToken(token))) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const session = await verifySessionToken(token);
  if (!session) {
    const authUrl = new URL("/auth", request.url);
    authUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(authUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/auth",
    "/dashboard/:path*",
    "/create/:path*",
    "/decks/:path*",
    "/attempts/:path*",
    "/quiz/:path*",
    "/results/:path*",
    "/settings/:path*",
  ],
};
