
import { NextRequest, NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { createOwnerSession } from "@/lib/owner-session";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const expectedOrigin = req.nextUrl.origin;
    const origin = req.headers.get("origin");

    console.log("[LOGIN_ORIGIN_DIAGNOSTIC]", {
      expectedOrigin,
      receivedOrigin: origin,
      host: req.headers.get("host"),
      forwardedHost: req.headers.get("x-forwarded-host"),
      forwardedProto: req.headers.get("x-forwarded-proto"),
    });

    if (!origin || origin !== expectedOrigin) {
      return NextResponse.json(
        { error: "Invalid request origin" },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const password = body?.password;

    if (typeof password !== "string" || password.length > 1024) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    const hash = process.env.OWNER_PASSWORD_HASH;

    if (!hash) {
      console.error("Owner password hash is not configured.");

      return NextResponse.json(
        { error: "Authentication unavailable" },
        { status: 503 }
      );
    }

    const valid = await compare(password, hash);
console.log("OWNER LOGIN CHECK:", {
  hashPresent: Boolean(hash),
  hashLength: hash?.length ?? 0,
  hashFormatValid: /^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/.test(hash ?? ""),
});
console.log("OWNER LOGIN CHECK:", {
  hashPresent: Boolean(hash),
  hashLength: hash.length,
  hashFormatValid: /^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/.test(hash),
});
 console.log("OWNER LOGIN DIAGNOSTIC:", {
  hashConfigured: Boolean(hash),
  hashFormatValid: /^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/.test(hash),
  passwordLength: password.length,
});

    if (!valid) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    await createOwnerSession();

    return NextResponse.json({
      success: true,
      role: "owner",
    });
  } catch (error) {
    console.error("Owner login failed:", error);

    return NextResponse.json(
      { error: "Authentication unavailable" },
      { status: 503 }
    );
  }
}
