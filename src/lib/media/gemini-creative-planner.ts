import "server-only";
import { generateGeminiDraft } from "../gemini-text";

type Product = {
    title: string;
    description?: string;
    vendor?: string;
};

export type CreativePlan = {
    concept: string;
    backgroundPrompt: string;
    headlines: string[];
    palette: string;
    transition: string;
    musicMood: string;
    source: string;
};

export async function createGeminiCreativePlan(
    product: Product,
    style: string
): Promise<CreativePlan> {

    console.log(
        "[GEMINI CREATIVE] Starting independent creative direction"
    );

    try {

        const result = await generateGeminiDraft({

            event: "Independent advertising creative direction",

            department: "Creative Director",

            channel: "Instagram and ecommerce",

            voice: "Determine the appropriate communication style from the product and audience.",

            positioning:
                "Create an original, commercially effective product advertisement.",

            detail: [

                "PRODUCT INFORMATION:",
                "Product: " + product.title,
                "Brand: " + (product.vendor || ""),
                "Description: " +
                    (product.description || "").slice(0, 3000),

                "CREATIVE PREFERENCE:",
                style === "AUTO"
                    ? "Choose the strongest original creative direction independently."
                    : "Use this preference as optional inspiration, not a mandatory visual template: " + style,

                "CREATIVE INDEPENDENCE:",
                "Develop an original advertising concept based on the actual product.",

                "Do not select from predefined background themes.",
                "Do not use predefined studio environments.",
                "Do not force a particular color palette.",
                "Do not force a particular camera angle.",
                "Do not force a particular product position or size.",
                "Do not force an empty central area.",
                "Do not automatically exclude people, props or other objects.",
                "Do not force a particular photography style.",

                "Independently determine the most suitable:",
                "- Advertising concept",
                "- Environment and background",
                "- Photography or artistic direction",
                "- Lighting and atmosphere",
                "- Camera perspective",
                "- Product placement and visual scale",
                "- Supporting objects and human presence",
                "- Color relationships",
                "- Composition and visual hierarchy",

                "Creative possibilities include lifestyle photography,",
                "editorial photography, commercial product photography,",
                "human interaction, contextual scenes, surreal concepts,",
                "graphic compositions and other suitable original approaches.",

                "These are possibilities, not mandatory templates.",

                "Use the actual product information.",
                "Never invent product features or advertising claims.",
                "Preserve the authenticity of the original product.",

                "Return a distinct concept title.",
                "Return a relevant product-specific advertising headline.",
                "Return a detailed visual generation prompt.",
                "Let the visual prompt describe the complete intended scene.",
                "Do not impose an arbitrary 500-character limit.",

                "Return original creative direction rather than a fixed template."

            ].join("\n")

        });

        const concept = String(result.title || "").trim();
        const headline = String(result.hook || "")
            .replace(/[\r\n]+/g, " ")
            .trim();

        const backgroundPrompt = String(result.content || "").trim();

        if (!concept || !headline || !backgroundPrompt) {
            throw new Error(
                "Gemini returned incomplete creative direction."
            );
        }

        console.log(
            "[GEMINI CREATIVE] Independent concept:",
            concept
        );

        console.log(
            "[GEMINI CREATIVE] Model:",
            result.model
        );

        return {

            concept,

            backgroundPrompt,

            headlines: [headline],

            // No preset visual settings.
            // Downstream components must determine these independently.
            palette: "",
            transition: "",
            musicMood: "",

            source: result.model

        };

    } catch (error) {

        console.error(
            "[GEMINI CREATIVE] Independent generation failed:",
            error
        );

        throw new Error(
            "Independent Gemini creative generation failed. " +
            "No hardcoded creative fallback was applied."
        );

    }
}