const fs = require("node:fs");
const path = require("node:path");

async function main() {
    const key = process.env.GOOGLE_API_KEY;
    const model = process.env.GOOGLE_IMAGE_MODEL
        || "gemini-2.5-flash-image";

    if (!key) {
        throw new Error("GOOGLE_API_KEY is missing");
    }

    console.log("Provider: Google Gemini");
    console.log("Image model:", model);

    const prompt = `
        Generate an original premium commercial photography background
        for a luxury black wristwatch advertisement.

        Invent a unique combination of textures, artistic patterns,
        materials, colors and cinematic lighting.

        Leave enough space for the original product photograph.
        Vertical 4:5 composition.
        No watches, products, text, logos or watermarks.
        Do not use a fixed template.
    `;

    const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": key
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: prompt }]
                }],
                generationConfig: {
                    responseModalities: ["TEXT", "IMAGE"]
                }
            })
        }
    );

    const data = await response.json();

    console.log("HTTP status:", response.status);

    if (!response.ok) {
        throw new Error(JSON.stringify(data.error, null, 2));
    }

    const parts = data.candidates?.flatMap(
        candidate => candidate.content?.parts || []
    ) || [];

    const image = parts.find(part => part.inlineData);

    if (!image) {
        throw new Error("Gemini returned no image");
    }

    const outputDir = path.resolve(".local-media", "gemini-tests");

    fs.mkdirSync(outputDir, { recursive: true });

    const extension =
        image.inlineData.mimeType === "image/jpeg"
            ? "jpg" : "png";

    const output = path.join(
        outputDir,
        `gemini-background-${Date.now()}.${extension}`
    );

    fs.writeFileSync(
        output,
        Buffer.from(image.inlineData.data, "base64")
    );

    console.log("SUCCESS: Image generated directly by Gemini");
    console.log("IMAGE_FILE=" + output);
}

main().catch(error => {
    console.error("GEMINI IMAGE ERROR:", error.message);
    process.exitCode = 1;
});
