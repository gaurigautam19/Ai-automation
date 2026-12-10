
import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Explicit local development authentication bypass.
  if (
    process.env.NODE_ENV === "development" &&
    process.env.LOCAL_AUTH_BYPASS === "true" &&
    
    request.headers.get("host") === "127.0.0.1:3000" &&
    path !== "/api/scheduler/cron" &&
    path !== "/api/connectors/signal-webhook"
  ) {
    const origin = request.headers.get("origin");

    if (
      origin &&
      origin !== "http://127.0.0.1:3000"
    ) {
      return NextResponse.json(
        { error: "Forbidden origin" },
        { status: 403 }
      );
    }

    if (path === "/login") {
      return NextResponse.redirect(
        new URL("/", request.url)
      );
    }

    return NextResponse.next();
  }

  // Public login, authentication, and health endpoints.
  if (
    path === "/login" ||
    path.startsWith("/api/auth/") ||
    path === "/api/health" ||
    path === "/favicon.ico" ||
    path.startsWith("/_next/")
  ) {
    return NextResponse.next();
  }

  // Machine endpoints use separate authentication.
  if (
    path === "/api/scheduler/cron" ||
    path === "/api/connectors/signal-webhook"
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get("owner_session")?.value;
  const secret = process.env.SESSION_SECRET;

  let authenticated = false;

  if (token && secret) {
    try {
      const key = Buffer.from(secret, "base64");

      if (key.length === 32) {
        const { payload } = await jwtVerify(
          token,
          new Uint8Array(key),
          { algorithms: ["HS256"] }
        );

        authenticated = payload.role === "owner";
      }
    } catch {
      authenticated = false;
    }
  }

  if (!authenticated) {
    if (path.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    return NextResponse.redirect(
      new URL("/login", request.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|.*\\..*).*)",
  ],
};
