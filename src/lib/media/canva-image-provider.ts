import "server-only";

import { randomUUID } from "node:crypto";
import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";

const API = "https://api.canva.com/rest/v1";

const TOKEN_PATH = path.resolve(
    ".local-media/canva/tokens.json"
);

let refreshInProgress: Promise<string> | null = null;

async function loadTokens() {
    return JSON.parse(
        await readFile(TOKEN_PATH, "utf8")
    );
}

async function refreshToken(): Promise<string> {

    const tokens = await loadTokens();

    const clientId = process.env.CANVA_CLIENT_ID;
    const clientSecret = process.env.CANVA_CLIENT_SECRET;

    if (!clientId || !clientSecret || !tokens.refresh_token) {
        throw new Error("Canva OAuth credentials missing");
    }

    const credentials = Buffer.from(
        `${clientId}:${clientSecret}`
    ).toString("base64");

    const response = await fetch(`${API}/oauth/token`, {
        method: "POST",
        headers: {
            Authorization: `Basic ${credentials}`,
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
            grant_type: "refresh_token",
            refresh_token: tokens.refresh_token
        }),
        signal: AbortSignal.timeout(30000)
    });

    const data = await response.json();

    if (!response.ok || !data.access_token || !data.refresh_token) {
        throw new Error(
            `Canva token renewal failed: HTTP ${response.status}`
        );
    }

    const temp = TOKEN_PATH + ".tmp";

    await writeFile(
        temp,
        JSON.stringify({
            ...data,
            obtainedAt: Date.now()
        }, null, 2),
        { mode: 0o600 }
    );

    await rename(temp, TOKEN_PATH);

    console.log("[CANVA] Access token renewed");

    return data.access_token;
}

async function getAccessToken(): Promise<string> {

    if (refreshInProgress) {
        return refreshInProgress;
    }

    const tokens = await loadTokens();

    const expiresAt =
        Number(tokens.obtainedAt || 0) +
        Number(tokens.expires_in || 0) * 1000;

    if (
        tokens.access_token &&
        Date.now() < expiresAt - 120000
    ) {
        return tokens.access_token;
    }

    if (!refreshInProgress) {
        refreshInProgress = refreshToken()
            .finally(() => {
                refreshInProgress = null;
            });
    }

    return refreshInProgress;
}

export async function generateCanvaImage(
    prompt: string,
    width = 1080,
    height = 1350
) {

    if (process.env.CANVA_ENABLED !== "true") {
        throw new Error("Canva generation is disabled");
    }

    if (!prompt.trim() || prompt.length > 10000) {
        throw new Error("Invalid Canva image prompt");
    }

    const accessToken = await getAccessToken();

    const headers = {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
    };

    const aspectRatio =
        width === height
            ? "square"
            : width > height
                ? "landscape"
                : height / width >= 1.7
                    ? "portrait"
                    : "portrait_4_5";

    console.log("[CANVA] Generating dynamic creative");
    console.log("[CANVA] Model: craft_v1_2k");
    console.log("[CANVA] Aspect ratio:", aspectRatio);

    const response = await fetch(
        `${API}/image-generations`,
        {
            method: "POST",
            headers,
            body: JSON.stringify({
                model: "craft_v1_2k",
                prompt,
                aspect_ratio: aspectRatio,
                idempotency_key: randomUUID()
            }),
            signal: AbortSignal.timeout(30000)
        }
    );

    const created = await response.json();

    if (!response.ok || !created.job?.id) {
        throw new Error(
            `Canva generation rejected: HTTP ${response.status} ${created.code || ""}`
        );
    }

    const jobId = created.job.id;

    console.log("[CANVA] Job created:", jobId);

    for (let attempt = 0; attempt < 60; attempt++) {

        await new Promise(resolve =>
            setTimeout(resolve, 5000)
        );

        const poll = await fetch(
            `${API}/image-generations/${jobId}`,
            {
                headers: {
                    Authorization:
                        `Bearer ${await getAccessToken()}`
                },
                signal: AbortSignal.timeout(30000)
            }
        );

        if (!poll.ok) {
            throw new Error(
                `Canva polling failed: HTTP ${poll.status}`
            );
        }

        const data = await poll.json();
        const job = data.job;

        console.log("[CANVA] Status:", job.status);

        if (job.status === "failed") {
            throw new Error(
                `Canva job failed: ${job.error?.code || "unknown"}`
            );
        }

        if (job.status === "success") {

            const imageUrl = new URL(job.result.image.url);

            if (imageUrl.protocol !== "https:") {
                throw new Error("Invalid Canva download URL");
            }

            const image = await fetch(imageUrl, {
                signal: AbortSignal.timeout(60000)
            });

            if (!image.ok) {
                throw new Error("Canva image download failed");
            }

            const buffer = Buffer.from(
                await image.arrayBuffer()
            );

            if (buffer.length > 25 * 1024 * 1024) {
                throw new Error("Canva image exceeds size limit");
            }

            console.log("[CANVA] Image generation successful");

            return {
                buffer,
                provider: "canva" as const,
                model: "craft_v1_2k",
                width: job.result.image.width,
                height: job.result.image.height
            };
        }
    }

    throw new Error(
        `Canva generation polling timed out: ${jobId}`
    );
}
