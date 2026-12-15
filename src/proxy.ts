import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/pending-donations",
  "/my-club",
  "/donations",
  "/profile",
  "/donors",
  "/search-blood",
  "/blood-requests",
];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;

  const safeCallbackUrl =
    pathname.startsWith("/") &&
    !pathname.startsWith("/api") &&
    !pathname.startsWith("/auth")
      ? pathname
      : "/dashboard";

  if (!token) {
    const signInUrl = new URL("/auth/sign-in", req.url);
    signInUrl.searchParams.set("callbackUrl", safeCallbackUrl);
    return NextResponse.redirect(signInUrl);
  }

  const session = await verifySessionToken(token);
  if (session) {
    return NextResponse.next();
  }

  const signInUrl = new URL("/auth/sign-in", req.url);
  signInUrl.searchParams.set("callbackUrl", safeCallbackUrl);
  const response = NextResponse.redirect(signInUrl);
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|icons|images|sw.js).*)",
  ],
};
