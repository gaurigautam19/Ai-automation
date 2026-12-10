import { geminiMediaFetch } from "./gemini-media-fetch";
import "server-only";

export async function analyzeProductVisually(
    product: {
        title: string;
        description?: string;
        vendor?: string;
    },
    originalImage: Buffer
) {

    const key = process.env.GOOGLE_API_KEY;

    const model = process.env.GOOGLE_TEXT_MODEL
        || "gemini-3.5-flash-lite";

    if (!key) {
        throw new Error("Google AI Studio API key missing.");
    }

    const prompt = [
        "Act as an expert commercial product photographer.",
        "Analyze the attached original product photograph.",
        "Product: " + product.title,
        "Brand: " + (product.vendor || ""),
        "Description: " + (product.description || "").slice(0, 1000),
        "",
        "Identify the exact product packaging, shape, materials,",
        "colors, label, logo, viewing angle and existing lighting.",
        "",
        "Design a unique photorealistic photography environment",
        "that complements this specific product.",
        "",
        "Preserve the original packaging completely.",
        "Never redesign the logo, label, shape or colors.",
        "Never introduce unrelated products or additional bottles.",
        "Never invent ingredients or product claims.",
        "Avoid floating products and artificial CGI aesthetics.",
        "Choose realistic surfaces, contact shadows and lighting.",
        "Analyze the actual product geometry before designing its environment.",
        "Determine which parts of the product can physically contact a supporting surface.",
        "Determine whether the selected product requires upright support, a holder, a display fixture or a compatible flat surface.",
        "Never suggest a flat lay merely because the product is a watch or jewelry.",
        "For a curved closed bracelet viewed from the front, prefer a compatible physical support when required.",
        "Dynamically invent suitable support materials, shapes and environments.",
        "Do not use a fixed stand design or predefined background template.",
        "The physical support must match the original viewing angle.",
        "Never suggest an environment requiring unseen product geometry.",
        "Describe the empty support structure accurately for the background generator.",
        "Use natural color grading and authentic textures.",
        "Make the product appear physically present in the scene.",
        "Do not use predefined background patterns or templates.",
        "",
        "Return concise visual analysis and photography direction."
    ].join("\n");

    const response = await geminiMediaFetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": key
            },
            body: JSON.stringify({
                contents: [{
                    parts: [
                        { text: prompt },
                        {
                            inlineData: {
                                mimeType: "image/jpeg",
                                data: originalImage.toString("base64")
                            }
                        }
                    ]
                }]
            }),
            
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            "Gemini visual analysis failed: HTTP " +
            response.status + " " +
            (data.error?.message || "")
        );
    }

    const analysis = data.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text || "")
        .join("\n")
        .trim();

    if (!analysis) {
        throw new Error("Gemini returned no visual analysis.");
    }

    console.log("[GEMINI VISION] Product:", product.title);
    console.log("[GEMINI VISION] Analysis:", analysis);

    return analysis;
}

