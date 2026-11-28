import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/login";

/**
 * Sends anyone without a session cookie to the login screen. It only checks
 * that the cookie exists; each page checks the session is live (getCurrentUser).
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Every page except sign-in and sign-up; API routes, Next.js assets and files (paths with a dot) pass through.
  matcher: ["/((?!login|signup|api|_next|.*\\.).*)"],
};
