const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const clientId = process.env.PINTEREST_CLIENT_ID;
const clientSecret = process.env.PINTEREST_CLIENT_SECRET;
const redirectUri = process.env.PINTEREST_REDIRECT_URI;

if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("Pinterest credentials missing from .env");
}

if (redirectUri !==
    "http://localhost:3000/api/pinterest/callback") {
    throw new Error("Pinterest redirect URI does not match");
}

const state = crypto.randomBytes(32).toString("hex");

const authorization = new URL(
    "https://www.pinterest.com/oauth/"
);

authorization.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "pins:read,boards:read,user_accounts:read",
    state
}).toString();

let processing = false;

const server = http.createServer(async (req, res) => {

    const url = new URL(req.url, redirectUri);

    if (url.pathname !== "/api/pinterest/callback") {
        res.writeHead(404);
        return res.end("Not found");
    }

    if (processing ||
        url.searchParams.get("state") !== state) {
        res.writeHead(403);
        return res.end("Invalid authorization state");
    }

    const code = url.searchParams.get("code");

    if (!code) {
        res.writeHead(400);
        res.end("Pinterest authorization not completed");
        server.close();
        return;
    }

    processing = true;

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
                    redirect_uri: redirectUri
                }),
                signal: AbortSignal.timeout(30000)
            }
        );

        const token = await response.json();

        if (!response.ok || !token.access_token) {
            throw new Error(
                "Pinterest token exchange failed: HTTP " +
                response.status
            );
        }

        const directory = path.resolve(
            ".local-media",
            "pinterest"
        );

        await fs.mkdir(directory, {
            recursive: true
        });

        await fs.writeFile(
            path.join(directory, "tokens.json"),
            JSON.stringify({
                ...token,
                obtainedAt: Date.now()
            }, null, 2),
            { mode: 0o600 }
        );

        console.log(
            "PINTEREST OAUTH CONNECTION SUCCESSFUL"
        );

        console.log(
            "Access token available:",
            Boolean(token.access_token)
        );

        console.log(
            "Refresh token available:",
            Boolean(token.refresh_token)
        );

        console.log(
            "Access token validity (days):",
            Number(token.expires_in) / 86400
        );

        console.log(
            "Refresh token validity (days):",
            token.refresh_token_expires_in
                ? Number(token.refresh_token_expires_in) / 86400
                : "Not returned"
        );

        console.log("Granted scopes:", token.scope);

        for (const endpoint of [
            "user_account",
            "boards",
            "pins"
        ]) {

            try {

                const result = await fetch(
                    `https://api.pinterest.com/v5/${endpoint}`,
                    {
                        headers: {
                            Authorization:
                                `Bearer ${token.access_token}`
                        },
                        signal: AbortSignal.timeout(30000)
                    }
                );

                console.log(
                    `[PINTEREST] ${endpoint}: HTTP ${result.status}`
                );

            } catch {

                console.log(
                    `[PINTEREST] ${endpoint}: Request failed`
                );
            }
        }

        res.writeHead(200, {
            "Content-Type": "text/plain",
            "Cache-Control": "no-store"
        });

        res.end(
            "Pinterest connected successfully. Return to PowerShell."
        );

    } catch (error) {

        console.error(
            "PINTEREST ERROR:",
            error.message
        );

        res.writeHead(500);
        res.end("Connection failed. Check PowerShell.");

    } finally {

        server.close();
    }
});

server.on("error", error => {
    console.error("LOCAL SERVER ERROR:", error.message);
    process.exitCode = 1;
});

server.listen(3000, "localhost", () => {

    console.log("\nPINTEREST AUTHORIZATION URL:\n");

    console.log(authorization.toString());

    console.log("\nOpen this URL in Chrome.");
});
