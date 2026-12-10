import "server-only";
import sharp from "sharp";

export async function generateGeminiCreativeImage(
    prompt: string,
    width: number = 1080,
    height: number = 1350
) {
    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false" ||
        process.env.GEMINI_IMAGE_ENABLED !== "true"
    ) {
        throw new Error("Gemini creative generation is disabled");
    }

    const key = process.env.GOOGLE_API_KEY?.trim();

    if (!key || key.startsWith("your_")) {
        throw new Error("Google API key is not configured");
    }

    const model =
        process.env.GOOGLE_IMAGE_MODEL ||
        "gemini-nano-banana-2.1";

    if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
        throw new Error("Invalid Gemini image model");
    }

    if (!prompt.trim() || prompt.length > 20000) {
        throw new Error("Invalid creative prompt");
    }

    if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 256 ||
        height < 256 ||
        width > 4096 ||
        height > 4096
    ) {
        throw new Error("Invalid image dimensions");
    }

    const ratio = width / height;

    const aspectRatio =
        Math.abs(ratio - 1) < 0.05
            ? "1:1"
            : Math.abs(ratio - 0.8) < 0.05
            ? "4:5"
            : Math.abs(ratio - 9 / 16) < 0.05
            ? "9:16"
            : ratio > 1
            ? "16:9"
            : "3:4";

    const imageSize =
        process.env.GEMINI_IMAGE_SIZE || "1K";

    if (!["1K", "2K", "4K"].includes(imageSize)) {
        throw new Error("Invalid Gemini image resolution");
    }

    console.log("[GEMINI IMAGE] Model:", model);
    console.log("[GEMINI IMAGE] Aspect:", aspectRatio);
    console.log("[GEMINI IMAGE] Quality:", imageSize);

    const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
            method: "POST",
            headers: {
                "x-goog-api-key": key,
                "Content-Type": "application/json"
            },
            redirect: "error",
            cache: "no-store",
            signal: AbortSignal.timeout(180000),
            body: JSON.stringify({
                contents: [{
                    role: "user",
                    parts: [{
                        text: prompt
                    }]
                }],
                generationConfig: {
                    candidateCount: 1,
                    responseModalities: ["IMAGE"],
                    imageConfig: {
                        aspectRatio,
                        imageSize
                    }
                }
            })
        }
    );

    if (!response.ok) {
        const failure = await response.json().catch(() => null);

        throw new Error(
            "Gemini image generation HTTP " +
            response.status + ": " +
            String(failure?.error?.message || "Unknown API error")
                .slice(0, 500)
        );
    }

    const result = await response.json();

    if (result.promptFeedback?.blockReason) {
        throw new Error("Gemini image prompt blocked by provider");
    }

    const candidate = result.candidates?.[0];

    if (candidate?.finishReason !== "STOP") {
        throw new Error(
            "Gemini image generation stopped: " +
            (candidate?.finishReason || "UNKNOWN")
        );
    }

    const part = candidate?.content?.parts?.find(
        (item: any) =>
            !item.thought &&
            typeof item.inlineData?.data === "string" &&
            item.inlineData?.mimeType?.startsWith("image/")
    );

    if (!part) {
        throw new Error("Gemini returned no image");
    }

    const raw = Buffer.from(
        part.inlineData.data,
        "base64"
    );

    if (!raw.length || raw.length > 50000000) {
        throw new Error("Invalid generated image size");
    }

    const prepared = await sharp(raw, {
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

    console.log(
        "[GEMINI IMAGE] Generation successful:",
        width,
        "x",
        height
    );

    return {
        base64: prepared.toString("base64"),
        mimeType: "image/jpeg" as const,
        model,
        provider: "gemini" as const
    };
}
