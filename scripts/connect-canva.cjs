const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const clientId = process.env.CANVA_CLIENT_ID;
const clientSecret = process.env.CANVA_CLIENT_SECRET;
const redirectUri = process.env.CANVA_REDIRECT_URI;

if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("Canva credentials missing from .env");
}

const redirect = new URL(redirectUri);

if (redirect.hostname !== "127.0.0.1") {
    throw new Error("Use the configured local loopback redirect URL.");
}

const verifier = crypto.randomBytes(48)
    .toString("base64url");

const challenge = crypto
    .createHash("sha256")
    .update(verifier)
    .digest("base64url");

const state = crypto.randomBytes(32)
    .toString("base64url");

const scopes = [
    "asset:read",
    "asset:write",
    "design:content:read",
    "design:content:write",
    "design:meta:read",
    "profile:read"
].join(" ");

const authorization = new URL(
    "https://www.canva.com/api/oauth/authorize"
);

authorization.search = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: scopes,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256"
}).toString();

let processing = false;

const server = http.createServer(async (req, res) => {

    const url = new URL(req.url, redirect.origin);

    if (url.pathname !== redirect.pathname) {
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
        return res.end("Canva authorization not completed");
    }

    processing = true;

    try {

        const credentials = Buffer.from(
            `${clientId}:${clientSecret}`
        ).toString("base64");

        const response = await fetch(
            "https://api.canva.com/rest/v1/oauth/token",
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
                    code_verifier: verifier,
                    redirect_uri: redirectUri
                }),
                signal: AbortSignal.timeout(30000)
            }
        );

        const token = await response.json();

        if (!response.ok || !token.access_token) {
            throw new Error(
                "Canva token exchange failed: HTTP " +
                response.status
            );
        }

        const directory = path.resolve(".local-media", "canva");

        await fs.mkdir(directory, { recursive: true });

        await fs.writeFile(
            path.join(directory, "tokens.json"),
            JSON.stringify({
                ...token,
                obtainedAt: Date.now()
            }, null, 2),
            { mode: 0o600 }
        );

        console.log("CANVA OAUTH CONNECTION SUCCESSFUL");

        const profile = await fetch(
            "https://api.canva.com/rest/v1/users/me/profile",
            {
                headers: {
                    Authorization: `Bearer ${token.access_token}`
                }
            }
        );

        console.log("Canva profile HTTP:", profile.status);

        const capabilities = await fetch(
            "https://api.canva.com/rest/v1/users/me/capabilities",
            {
                headers: {
                    Authorization: `Bearer ${token.access_token}`
                }
            }
        );

        console.log(
            "Canva capabilities HTTP:",
            capabilities.status
        );

        if (capabilities.ok) {
            console.log(
                JSON.stringify(await capabilities.json(), null, 2)
            );
        }

        res.writeHead(200, {
            "Content-Type": "text/plain"
        });

        res.end(
            "Canva connected successfully. Return to PowerShell."
        );

    } catch (error) {

        console.error("CANVA ERROR:", error.message);

        res.writeHead(500);
        res.end("Connection failed. Check PowerShell.");

    } finally {

        server.close();
    }
});

server.listen(
    Number(redirect.port || 3000),
    "127.0.0.1",
    () => {
        console.log("\nCANVA AUTHORIZATION URL:\n");
        console.log(authorization.toString());
        console.log("\nOpen this URL in your browser.");
    }
);
