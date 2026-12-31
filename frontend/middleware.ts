import { NextResponse, type NextRequest } from "next/server";

const REFRESH_COOKIE = process.env.REFRESH_COOKIE_NAME || "refresh_token";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = Boolean(request.cookies.get(REFRESH_COOKIE)?.value);

  if (pathname.startsWith("/admin-login")) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin") && !hasSessionCookie) {
    return NextResponse.redirect(new URL("/admin-login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/admin-login"],
};
