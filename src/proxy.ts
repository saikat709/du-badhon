import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifyAdminSessionToken,
  verifySessionToken,
} from "@/lib/auth";
import { getHostContext } from "@/lib/tenant";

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
  const hostCtx = getHostContext(req.headers.get("host"));

  // Never expose /admin path directly; also block internal /admin-portal on non-admin hosts
  if (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    (hostCtx.mode !== "admin" &&
      (pathname.startsWith("/admin-portal") || pathname.startsWith("/api/admin")))
  ) {
    return NextResponse.rewrite(new URL("/not-found", req.url));
  }

  // Super-Admin subdomain routing (admin.<domain>)
  if (hostCtx.mode === "admin") {
    if (pathname.startsWith("/api/admin")) {
      return NextResponse.next();
    }

    const adminToken = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const adminSession = adminToken ? await verifyAdminSessionToken(adminToken) : null;

    if (pathname === "/login" || pathname === "/admin-portal/login") {
      if (adminSession) {
        return NextResponse.redirect(new URL("/", req.url));
      }
      return NextResponse.rewrite(new URL("/admin-portal/login", req.url));
    }

    if (!adminSession) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    if (pathname === "/" || pathname === "/admin-portal") {
      return NextResponse.rewrite(new URL("/admin-portal", req.url));
    }

    if (
      pathname === "/universities" ||
      pathname === "/units" ||
      pathname === "/users"
    ) {
      return NextResponse.rewrite(new URL(`/admin-portal${pathname}`, req.url));
    }

    return NextResponse.next();
  }

  // University tenant or root host auth check
  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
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
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icons|images|sw.js).*)",
  ],
};
