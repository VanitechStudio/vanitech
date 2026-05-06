import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const AUTH_COOKIE_KEY = "vanium_admin_access_token";
const LOGIN_PATH = "/login";
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/users",
  "/storage",
  "/workspaces",
  "/activity",
  "/system",
  "/settings",
];

function isProtectedPath(pathname: string) {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasTokenCookie = Boolean(request.cookies.get(AUTH_COOKIE_KEY)?.value);

  // Double-auth model:
  // 1) Cloudflare Access guards the host before the request reaches this app.
  // 2) This proxy still enforces native Vanium Admin JWT presence for app routes.
  if (isProtectedPath(pathname) && !hasTokenCookie) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = LOGIN_PATH;
    loginUrl.searchParams.set("error", "session-expired");
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/users/:path*", "/storage/:path*", "/workspaces/:path*", "/activity/:path*", "/system/:path*", "/settings/:path*"],
};
