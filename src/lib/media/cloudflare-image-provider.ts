// FINISHED_ADVERTISING_CANVAS_V12C2

import "server-only";
import sharp from "sharp";

export async function generateCloudflareImage(
    prompt: string,
    width: number = 1080,
    height: number = 1080
) {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false" ||
        process.env.CLOUDFLARE_AI_ENABLED !== "true"
    ) {
        throw new Error("Cloudflare creative generation is disabled");
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    const token = process.env.CLOUDFLARE_API_TOKEN?.trim();

    if (!accountId || !token) {
        throw new Error("Cloudflare credentials are missing");
    }

    if (!/^[a-f0-9]{32}$/i.test(accountId)) {
        throw new Error("Invalid Cloudflare account ID");
    }

    const model = "@cf/black-forest-labs/flux-1-schnell";

    if (!prompt.trim()) {
        throw new Error("Empty creative prompt");
    }

    if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 256 ||
        height < 256 ||
        width > 4096 ||
        height > 4096
    ) {
        throw new Error("Invalid creative dimensions");
    }

        // AUTONOMOUS_CLOUDFLARE_PROVIDER_V5
    // Execute the supplied dynamic creative direction.
    // Do not impose provider-specific visual templates.

    const normalizedPrompt =
        (function normalizeAdvertisingScene(prompt: string) {
    return prompt
        .replace(/\b(?:(?:professional|commercial|photography|photographic|minimalist)\s+)?studio\s+(?:scene|environment|setting|concept|backdrop)\b/gi,
            "finished commercial advertising canvas")
        .replace(/\bkey light\b/gi, "directional illumination")
        .replace(/\s+/g, " ")
        .trim();
})(prompt);

    const protectionRules = [
        "Create a finished commercial advertising artwork with intentional visual composition extending to every edge of the image.",
        "Unoccupied staging area. Preserve relevant environmental details.",
        "No generated merchandise, invented packaging, logos, advertising text or watermarks.",
        "No unrelated production equipment."
    ].join(" ");

    const finalPrompt =
        normalizedPrompt + " " + protectionRules;

    // CLOUDFLARE_PROMPT_VALIDATION_V51
    const MAX_PROMPT_LENGTH = 2048;

    if (finalPrompt.length > MAX_PROMPT_LENGTH) {
        throw new Error(
            "Cloudflare prompt length " +
            finalPrompt.length +
            " exceeds the maximum of " +
            MAX_PROMPT_LENGTH +
            " characters. Adjust the dynamic prompt budget."
        );
    }

    console.log(
        "[CLOUDFLARE V5.1] Prompt budget validated:",
        finalPrompt.length + "/" + MAX_PROMPT_LENGTH
    );

    console.log(
        "[CLOUDFLARE V5] Autonomous scene generation"
    );

    console.log(
        "[CLOUDFLARE V5] Original prompt length:",
        normalizedPrompt.length
    );

    console.log(
        "[CLOUDFLARE V5] Final prompt length:",
        finalPrompt.length
    );

    console.log(
        "[CLOUDFLARE V5] Final dynamic prompt:",
        finalPrompt
    );

    console.log("[CLOUDFLARE AI] Model:", model);
    console.log("[CLOUDFLARE AI] Generating background");

    let prepared: Buffer | null = null;
    let lastError = "Unknown Cloudflare error";

    const MAX_ATTEMPTS = 3;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {

        console.log(
            `[CLOUDFLARE AI] Generation attempt ${attempt}/${MAX_ATTEMPTS}`
        );

        let response: Response;

        try {

            response = await fetch(
                `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        prompt: finalPrompt,
                        steps: 8
                    }),
                    cache: "no-store",
                    redirect: "error",
                    signal: AbortSignal.timeout(120000)
                }
            );

        } catch (error) {

            lastError = error instanceof Error
                ? error.message
                : "Unknown network error";

            console.warn(
                "[CLOUDFLARE AI] Network/timeout failure:",
                lastError
            );

            if (attempt === MAX_ATTEMPTS) {
                throw new Error(
                    "Cloudflare network generation failed after " +
                    MAX_ATTEMPTS + " attempts: " + lastError
                );
            }

            await new Promise(resolve =>
                setTimeout(resolve, 1000 * attempt)
            );

            continue;
        }

        if (!response.ok) {

            lastError = "HTTP " + response.status;

            const retryable =
                response.status === 429 ||
                response.status >= 500;

            if (!retryable || attempt === MAX_ATTEMPTS) {
                throw new Error(
                    "Cloudflare AI generation failed: " + lastError
                );
            }

            const retryAfter = response.headers.get("Retry-After");

            let delayMs = 1000 * attempt;

            if (retryAfter) {
                const seconds = Number(retryAfter);
                const dateDelay = Date.parse(retryAfter) - Date.now();

                if (Number.isFinite(seconds) && seconds >= 0) {
                    delayMs = seconds * 1000;
                } else if (Number.isFinite(dateDelay) && dateDelay > 0) {
                    delayMs = dateDelay;
                }
            }

            delayMs = Math.max(1000, Math.min(delayMs, 10000));

            console.warn(
                "[CLOUDFLARE AI] Retrying HTTP failure:",
                response.status,
                "after",
                delayMs,
                "ms"
            );

            await new Promise(resolve =>
                setTimeout(resolve, delayMs)
            );

            continue;
        }

        let result: {
            success?: boolean;
            errors?: unknown;
            result?: { image?: unknown };
        };

        try {

            const responseText = await response.text();

            result = JSON.parse(responseText);

        } catch (error) {

            lastError = "Cloudflare returned invalid JSON";

            console.warn(
                "[CLOUDFLARE AI] Invalid JSON response"
            );

            if (attempt === MAX_ATTEMPTS) {
                throw new Error(
                    lastError + " after " + MAX_ATTEMPTS + " attempts"
                );
            }

            await new Promise(resolve =>
                setTimeout(resolve, 1000 * attempt)
            );

            continue;
        }

        if (result.success !== true) {
            throw new Error(
                "Cloudflare AI rejected generation: HTTP " +
                response.status
            );
        }

        try {

            const image = result.result?.image;

            if (
                typeof image !== "string" ||
                !image.length ||
                !/^[A-Za-z0-9+/]*={0,2}$/.test(image) ||
                image.length % 4 === 1
            ) {
                throw new Error("Invalid Cloudflare Base64 image");
            }

            const original = Buffer.from(image, "base64");

            if (!original.length || original.length > 50000000) {
                throw new Error("Invalid Cloudflare image size");
            }

            const metadata = await sharp(original, {
                limitInputPixels: 50000000
            }).metadata();

            if (
                !metadata.width ||
                !metadata.height ||
                !["png", "jpeg", "webp"].includes(metadata.format || "")
            ) {
                throw new Error("Invalid Cloudflare image format or dimensions");
            }

            prepared = await sharp(original, {
                limitInputPixels: 50000000
            })
                .rotate()
                .resize(width, height, {
                    fit: "cover",
                    position: "centre"
                })
                .flatten({ background: "#ffffff" })
                .jpeg({ quality: 96 })
                .toBuffer();

            if (!prepared.length) {
                throw new Error("Cloudflare image processing returned empty output");
            }

            break;

        } catch (error) {

            lastError = error instanceof Error
                ? error.message
                : "Unknown image validation error";

            console.warn(
                "[CLOUDFLARE AI] Image validation failed:",
                lastError
            );

            if (attempt === MAX_ATTEMPTS) {
                throw new Error(
                    "Cloudflare image validation failed after " +
                    MAX_ATTEMPTS + " attempts: " + lastError
                );
            }

            await new Promise(resolve =>
                setTimeout(resolve, 1000 * attempt)
            );
        }
    }

    if (!prepared) {
        throw new Error(
            "Cloudflare generation exhausted all attempts: " + lastError
        );
    }
    console.log(
        "[CLOUDFLARE AI] Background generated:",
        width,
        "x",
        height
    );

    return {
        base64: prepared.toString("base64"),
        mimeType: "image/jpeg" as const,
        model,
        provider: "cloudflare" as const
    };
}

