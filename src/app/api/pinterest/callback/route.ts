import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, writeFile, rename, rm } from "node:fs/promises";
import path from "node:path";

import { verifyOwnerSession } from "@/lib/owner-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let exchangeRunning = false;

function finish(status: string) {

    const response = NextResponse.redirect(
        new URL(
            "/?pinterest=" + encodeURIComponent(status),
            "http://localhost:3000"
        )
    );

    response.cookies.set(
        "pinterest_oauth_state",
        "",
        {
            maxAge: 0,
            path: "/api/pinterest/callback",
            httpOnly: true,
            sameSite: "lax"
        }
    );

    response.headers.set("Cache-Control", "no-store");

    return response;
}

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
        request.headers.get("host") !== "localhost:3000"
    ) {
        return finish("disabled");
    }

    const url = new URL(request.url);

    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");

    const expectedState =
        request.cookies.get("pinterest_oauth_state")?.value;

    if (url.searchParams.has("error")) {
        return finish("authorization-denied");
    }

    if (
        !code ||
        !state ||
        !expectedState ||
        !/^[a-f0-9]{64}$/.test(state) ||
        !/^[a-f0-9]{64}$/.test(expectedState) ||
        !timingSafeEqual(
            Buffer.from(state),
            Buffer.from(expectedState)
        )
    ) {
        return finish("invalid-state");
    }

    if (exchangeRunning) {
        return finish("connection-in-progress");
    }

    const clientId = process.env.PINTEREST_CLIENT_ID;
    const clientSecret = process.env.PINTEREST_CLIENT_SECRET;
    const redirectUri = process.env.PINTEREST_REDIRECT_URI;

    if (
        !clientId ||
        !clientSecret ||
        redirectUri !== "http://localhost:3000/api/pinterest/callback"
    ) {
        return finish("configuration-error");
    }

    exchangeRunning = true;

    let temporaryFile: string | undefined;

    try {

        const credentials = Buffer.from(
            `${clientId}:${clientSecret}`
        ).toString("base64");

        const response = await fetch(
            "https://api.pinterest.com/v5/oauth/token",
            {
                method: "POST",
                headers: {
                    Authorization: `Basic ${credentials}`,
                    "Content-Type":
                        "application/x-www-form-urlencoded"
                },
                body: new URLSearchParams({
                    grant_type: "authorization_code",
                    code,
                    redirect_uri: redirectUri,
                    continuous_refresh: "true"
                }),
                redirect: "error",
                cache: "no-store",
                signal: AbortSignal.timeout(30000)
            }
        );

        if (!response.ok) {

            console.warn(
                "[PINTEREST OAUTH] Token exchange HTTP:",
                response.status
            );

            return finish("token-exchange-failed");
        }

        const tokens = await response.json();

        if (
            typeof tokens.access_token !== "string" ||
            typeof tokens.refresh_token !== "string" ||
            !Number.isFinite(tokens.expires_in) ||
            tokens.expires_in <= 0
        ) {
            return finish("invalid-token-response");
        }

        // Verify the authorized account before replacing tokens.

        const accountResponse = await fetch(
            "https://api.pinterest.com/v5/user_account",
            {
                headers: {
                    Authorization: `Bearer ${tokens.access_token}`
                },
                cache: "no-store",
                redirect: "error",
                signal: AbortSignal.timeout(30000)
            }
        );

        if (!accountResponse.ok) {
            return finish("account-verification-failed");
        }

        const account = await accountResponse.json();

        if (account.username?.toLowerCase() !== "dailusretail") {
            return finish("unexpected-pinterest-account");
        }

        const directory = path.join(
            process.cwd(),
            ".local-media",
            "pinterest"
        );

        await mkdir(directory, { recursive: true });

        const tokenFile = path.join(
            directory,
            "tokens.json"
        );

        temporaryFile = path.join(
            directory,
            `tokens-${randomUUID()}.tmp`
        );

        await writeFile(
            temporaryFile,
            JSON.stringify({
                ...tokens,
                obtainedAt: Date.now()
            }, null, 2),
            { encoding: "utf8", mode: 0o600 }
        );

        await rename(temporaryFile, tokenFile);

        temporaryFile = undefined;

        console.log(
            "[PINTEREST OAUTH] Dashboard connection successful"
        );

        console.log(
            "[PINTEREST OAUTH] Account verified: dailusretail"
        );

        return finish("connected");

    } catch {

        console.error(
            "[PINTEREST OAUTH] Dashboard connection failed"
        );

        return finish("connection-failed");

    } finally {

        exchangeRunning = false;

        if (temporaryFile) {
            await rm(
                temporaryFile,
                { force: true }
            ).catch(() => {});
        }
    }
}
