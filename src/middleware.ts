import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  LEGACY_SESSION_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifySession,
} from "@/lib/session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/api/cart") ||
    pathname.startsWith("/api/orders") ||
    pathname.startsWith("/api/admin")
  ) {
    try {
      const primaryToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
      const legacyToken =
        process.env.LEGACY_TELEGRAM_AUTH_ENABLED === "true"
          ? request.cookies.get(LEGACY_SESSION_COOKIE_NAME)?.value
          : undefined;
      const token = primaryToken || legacyToken;

      if (!token) {
        return new NextResponse(
          JSON.stringify({
            success: false,
            error: "Unauthorized - لطفا وارد شوید",
          }),
          {
            status: 401,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      const session = await verifySession(token);

      if (!session || typeof session.userId !== "number") {
        return new NextResponse(
          JSON.stringify({
            success: false,
            error: "Unauthorized - لطفا وارد شوید",
          }),
          {
            status: 401,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      if (
        pathname.startsWith("/api/admin") &&
        (!session.isAdmin || session.role !== "ADMIN")
      ) {
        return new NextResponse(
          JSON.stringify({
            success: false,
            error: "دسترسی غیرمجاز",
          }),
          {
            status: 403,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      const requestHeaders = new Headers(request.headers);
      requestHeaders.set("x-session-user-id", String(session.userId));
      requestHeaders.set(
        "x-session-is-admin",
        session.isAdmin ? "true" : "false",
      );
      requestHeaders.set(
        "x-session-role",
        session.role ?? (session.isAdmin ? "ADMIN" : "CUSTOMER"),
      );

      if (session.username) {
        requestHeaders.set("x-session-username", session.username);
      }

      return NextResponse.next({
        request: {
          headers: requestHeaders,
        },
      });
    } catch (error) {
      console.error("❌ Middleware authentication error:", error);

      return new NextResponse(
        JSON.stringify({
          success: false,
          error: "Authentication failed",
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        },
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/cart/:path*", "/api/orders/:path*", "/api/admin/:path*"],
};
