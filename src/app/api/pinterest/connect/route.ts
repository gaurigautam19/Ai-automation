import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { verifyOwnerSession } from "@/lib/owner-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {

    if (!(await verifyOwnerSession())) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 }
        );
    }

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false" ||
        process.env.PINTEREST_ENABLED !== "true" ||
        request.headers.get("host") !== "localhost:3000" ||
        request.headers.get("sec-fetch-site") === "cross-site"
    ) {
        return NextResponse.json(
            { error: "Pinterest connection unavailable" },
            { status: 403 }
        );
    }

    const clientId = process.env.PINTEREST_CLIENT_ID;
    const redirectUri = process.env.PINTEREST_REDIRECT_URI;

    if (
        !clientId ||
        redirectUri !== "http://localhost:3000/api/pinterest/callback"
    ) {
        return NextResponse.json(
            { error: "Pinterest OAuth configuration incomplete" },
            { status: 500 }
        );
    }

    const state = randomBytes(32).toString("hex");

    const authorization = new URL(
        "https://www.pinterest.com/oauth/"
    );

    authorization.searchParams.set("client_id", clientId);
    authorization.searchParams.set("redirect_uri", redirectUri);
    authorization.searchParams.set("response_type", "code");

    authorization.searchParams.set(
        "scope",
        "boards:read,pins:read,user_accounts:read"
    );

    authorization.searchParams.set("state", state);

    const response = NextResponse.redirect(authorization);

    response.cookies.set(
        "pinterest_oauth_state",
        state,
        {
            httpOnly: true,
            sameSite: "lax",
            secure: false,
            maxAge: 600,
            path: "/api/pinterest/callback"
        }
    );

    response.headers.set("Cache-Control", "no-store");

    return response;
}
