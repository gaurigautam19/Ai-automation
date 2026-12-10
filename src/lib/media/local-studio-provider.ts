
import "server-only";
import sharp from "sharp";

export type StudioMode = "UPRIGHT" | "FLAT_LAY";

export async function generateLocalStudioBackground(
    width: number = 1080,
    height: number = 1920,
    mode: StudioMode = "UPRIGHT"
) {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false"
    ) {
        throw new Error("Local studio safety check failed.");
    }

    if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 256 ||
        height < 256 ||
        width > 4096 ||
        height > 4096
    ) {
        throw new Error("Invalid studio dimensions.");
    }

    if (mode !== "UPRIGHT" && mode !== "FLAT_LAY") {
        throw new Error("Invalid local studio mode.");
    }

    const horizon = Math.round(height * 0.68);

    const definitions = `
        <defs>
            <linearGradient id="wall"
                x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#E8E4EE"/>
                <stop offset="55%" stop-color="#B9B0C9"/>
                <stop offset="100%" stop-color="#756B88"/>
            </linearGradient>

            <linearGradient id="floor"
                x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#D8D3DE"/>
                <stop offset="100%" stop-color="#8A8199"/>
            </linearGradient>

            <radialGradient id="light"
                cx="35%" cy="25%" r="65%">
                <stop offset="0%"
                    stop-color="#FFFFFF"
                    stop-opacity="0.65"/>
                <stop offset="100%"
                    stop-color="#FFFFFF"
                    stop-opacity="0"/>
            </radialGradient>
        </defs>
    `;

    const uprightSurface = `
        <rect x="0"
              y="${horizon}"
              width="${width}"
              height="${height - horizon}"
              fill="url(#floor)"/>

        <line x1="0"
              y1="${horizon}"
              x2="${width}"
              y2="${horizon}"
              stroke="#FFFFFF"
              stroke-opacity="0.15"
              stroke-width="2"/>
    `;

    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg"
             width="${width}"
             height="${height}"
             viewBox="0 0 ${width} ${height}">

            ${definitions}

            <rect width="${width}"
                  height="${height}"
                  fill="url(#wall)"/>

            <rect width="${width}"
                  height="${height}"
                  fill="url(#light)"/>

            ${mode === "UPRIGHT" ? uprightSurface : ""}

        </svg>
    `;

    const buffer = await sharp(Buffer.from(svg))
        .jpeg({ quality: 96 })
        .toBuffer();

    console.log("[LOCAL STUDIO V2] Mode:", mode);

    console.log(
        "[LOCAL STUDIO V2] Background generated:",
        width,
        "x",
        height
    );

    return {
        base64: buffer.toString("base64"),
        mimeType: "image/jpeg" as const,
        model: "local-studio-v2",
        provider: "studio" as const
    };
}
