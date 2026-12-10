import { generateCloudflareImage } from "./cloudflare-image-provider";
import "server-only";

import sharp from "sharp";
import { generateLocalStudioBackground } from "./local-studio-provider";

import { generateCanvaImage } from "./canva-image-provider";
import { generateNvidiaImage } from "./nvidia-image";

type Provider = "canva" | "nvidia";

let canvaCooldownUntil = 0;

const COOLDOWN_MS = 15 * 60 * 1000;

function eligibleForFallback(error: unknown): boolean {

    const message = error instanceof Error
        ? error.message
        : String(error);

    // Never bypass content or safety restrictions.

    if (
        /content.?filter|moderation|policy|unsafe|prohibited|safety|blocked|rejected|refused/i
            .test(message)
    ) {
        return false;
    }

    const name = error instanceof Error ? error.name : "";

    return (
        /429|502|503|504|quota|credit|rate.?limit|resource.?exhausted|service.?unavailable|fetch failed|network|timed? ?out|timeout|abort|json|unexpected token/i.test(message) ||
        /AbortError|TimeoutError|SyntaxError/i.test(name)
    );
}

async function renderWithProvider(
    provider: Provider,
    prompt: string,
    width: number,
    height: number
) {

    if (provider === "canva") {

        console.log("[CREATIVE AUTO] Using Canva CRAFT");

        const result = await generateCanvaImage(
            prompt,
            width,
            height
        );

        const buffer = await sharp(result.buffer)
            .jpeg({ quality: 96 })
            .toBuffer();

        return {
            base64: buffer.toString("base64"),
            mimeType: "image/jpeg" as const,
            model: result.model,
            provider: "canva" as const
        };
    }

    console.log("[CREATIVE AUTO] Using NVIDIA FLUX");

    const result = await generateNvidiaImage(prompt);

    return {
        ...result,
        provider: "nvidia" as const
    };
}

export async function generateCreativeBackground(
    prompt: string,
    width: number = 1080,
    height: number = 1350
) {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false"
    ) {
        throw new Error("Creative generation safety check failed");
    }

    const canvaEnabled =
        process.env.CANVA_ENABLED === "true";

    const fallbackEnabled =
        process.env.CREATIVE_FALLBACK_ENABLED === "true";

    const configured =
        process.env.CREATIVE_IMAGE_PROVIDER || "canva";

    if (
        configured !== "canva" &&
        configured !== "nvidia" && configured !== "studio" && configured !== "cloudflare"
    ) {
        throw new Error("Invalid creative provider configuration");
    }

    if (configured === "cloudflare") {

        try {

            console.log("[CREATIVE AUTO] Using Cloudflare FLUX");

            return await generateCloudflareImage(
                prompt,
                width,
                height
            );

        } catch (error) {

            if (
                !fallbackEnabled ||
                !eligibleForFallback(error)
            ) {
                throw error;
            }

            console.warn(
                "[CREATIVE AUTO] Cloudflare transient failure. Activating NVIDIA fallback."
            );

            try {

                const result = await renderWithProvider(
                    "nvidia",
                    prompt,
                    width,
                    height
                );

                console.log(
                    "[CREATIVE AUTO] Successful recovery provider: NVIDIA"
                );

                return result;

            } catch (fallbackError) {

                const primaryMessage = error instanceof Error
                    ? error.message
                    : "Unknown Cloudflare error";

                const fallbackMessage = fallbackError instanceof Error
                    ? fallbackError.message
                    : "Unknown NVIDIA error";

                throw new Error(
                    "Cloudflare generation and NVIDIA fallback both failed. " +
                    "Cloudflare: " + primaryMessage +
                    ". NVIDIA: " + fallbackMessage
                );
            }
        }
    }

    if (configured === "studio") {

        // AUTONOMOUS_BACKGROUND_PROVIDER_GUARD_V5
        // Procedural studio rendering is permitted
        // only during explicitly authorized debugging.

        if (
            process.env.CREATIVE_STUDIO_DEBUG_ENABLED !== "true"
        ) {
            throw new Error(
                "Local Studio is restricted to explicit debug mode. Select an authorized AI image provider for autonomous background generation."
            );
        }

        console.warn(
            "[CREATIVE V5] Procedural studio debug mode active"
        );

        const studioMode =
            prompt.includes("[LOCAL_STUDIO_MODE:FLAT_LAY]")
                ? "FLAT_LAY"
                : "UPRIGHT";

        console.log(
            "[CREATIVE AUTO] Local Studio mode:",
            studioMode
        );

        return generateLocalStudioBackground(
            width,
            height,
            studioMode
        );
    }
    if (configured === "nvidia") {

        return renderWithProvider(
            "nvidia", prompt, width, height
        );
    }

    if (!canvaEnabled) {

        if (!fallbackEnabled) {
            throw new Error("Canva is disabled");
        }

        return renderWithProvider(
            "nvidia", prompt, width, height
        );
    }

    if (
        fallbackEnabled &&
        Date.now() < canvaCooldownUntil
    ) {

        console.log(
            "[CREATIVE AUTO] Canva cooldown active"
        );

        return renderWithProvider(
            "nvidia", prompt, width, height
        );
    }

    try {

        const result = await renderWithProvider(
            "canva", prompt, width, height
        );

        canvaCooldownUntil = 0;

        console.log(
            "[CREATIVE AUTO] Successful provider: Canva"
        );

        return result;

    } catch (error) {

        if (
            !fallbackEnabled ||
            !eligibleForFallback(error)
        ) {
            throw error;
        }

        canvaCooldownUntil =
            Date.now() + COOLDOWN_MS;

        console.warn(
            "[CREATIVE AUTO] Eligible Canva failure"
        );

        console.log(
            "[CREATIVE AUTO] Switching to NVIDIA fallback"
        );

        const result = await renderWithProvider(
            "nvidia", prompt, width, height
        );

        console.log(
            "[CREATIVE AUTO] Successful provider: NVIDIA"
        );

        return result;
    }
}



