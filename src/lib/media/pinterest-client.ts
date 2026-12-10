import "server-only";

import path from "node:path";
import { readFile, writeFile, rename } from "node:fs/promises";

const API = "https://api.pinterest.com/v5";

const TOKEN_PATH = path.resolve(
    ".local-media",
    "pinterest",
    "tokens.json"
);

type PinterestTokens = {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    refresh_token_expires_in?: number;
    obtainedAt: number;
    scope?: string;
};

let refreshing: Promise<string> | null = null;

async function loadTokens(): Promise<PinterestTokens> {

    return JSON.parse(
        await readFile(TOKEN_PATH, "utf8")
    );
}

async function renewToken(): Promise<string> {

    const tokens = await loadTokens();

    const clientId = process.env.PINTEREST_CLIENT_ID;
    const clientSecret = process.env.PINTEREST_CLIENT_SECRET;

    if (!clientId || !clientSecret || !tokens.refresh_token) {
        throw new Error("Pinterest OAuth credentials missing");
    }

    const credentials = Buffer.from(
        `${clientId}:${clientSecret}`
    ).toString("base64");

    const response = await fetch(
        `${API}/oauth/token`,
        {
            method: "POST",
            headers: {
                Authorization: `Basic ${credentials}`,
                "Content-Type":
                    "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                grant_type: "refresh_token",
                refresh_token: tokens.refresh_token
            }),
            signal: AbortSignal.timeout(30000)
        }
    );

    const data = await response.json();

    if (
        !response.ok ||
        !data.access_token ||
        !data.refresh_token
    ) {
        throw new Error(
            `Pinterest token renewal failed: HTTP ${response.status}`
        );
    }

    const updated = {
        ...tokens,
        ...data,
        obtainedAt: Date.now()
    };

    const temporary = TOKEN_PATH + ".tmp";

    await writeFile(
        temporary,
        JSON.stringify(updated, null, 2),
        { mode: 0o600 }
    );

    await rename(temporary, TOKEN_PATH);

    console.log(
        "[PINTEREST] Access and refresh tokens renewed"
    );

    return updated.access_token;
}

export async function getPinterestAccessToken(): Promise<string> {

    if (refreshing) {
        return refreshing;
    }

    const tokens = await loadTokens();

    const expiresAt =
        Number(tokens.obtainedAt) +
        Number(tokens.expires_in) * 1000;

    const renewalBuffer =
        24 * 60 * 60 * 1000;

    if (
        tokens.access_token &&
        Date.now() < expiresAt - renewalBuffer
    ) {
        return tokens.access_token;
    }

    if (!refreshing) {

        refreshing = renewToken().finally(() => {
            refreshing = null;
        });
    }

    return refreshing;
}

export async function pinterestRead(
    endpoint: string
) {

    const allowed = [
        "user_account",
        "boards",
        "pins"
    ];

    if (!allowed.includes(endpoint)) {
        throw new Error(
            "Pinterest endpoint not permitted"
        );
    }

    const token = await getPinterestAccessToken();

    const response = await fetch(
        `${API}/${endpoint}`,
        {
            headers: {
                Authorization: `Bearer ${token}`
            },
            signal: AbortSignal.timeout(30000),
            cache: "no-store"
        }
    );

    if (!response.ok) {
        throw new Error(
            `Pinterest ${endpoint}: HTTP ${response.status}`
        );
    }

    console.log(
        `[PINTEREST] ${endpoint}: HTTP ${response.status}`
    );

    return response.json();
}
