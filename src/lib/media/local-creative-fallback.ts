import "server-only";

import type { CreativeDesignPlan } from "./creative-design-planner";
import type { ProductVisualDNA } from "./product-visual-dna";

// LOCAL_CREATIVE_FALLBACK_V1

type LocalProduct = {
    id: number;
    title: string;
    vendor?: string;
    description?: string;
};

type Geometry = {
    available: boolean;
    aspectRatio?: number;
    reason?: string;
};

type DirectionInput = {
    product: LocalProduct;
    geometry: Geometry;
    dna: ProductVisualDNA;
    style: string;
    history: string;
    referenceIntelligence: string;
    photographyRules: string;
};

const clamp = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, v));

function stableHash(value: string): number {
    let hash = 2166136261;

    for (let i = 0; i < value.length; i++) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }

    return hash >>> 0;
}

const DIRECTIONS = [
    {
        name: "EDITORIAL MINIMALISM",
        environment:
            "A refined editorial studio with a warm neutral architectural backdrop, subtle natural gradients and carefully controlled soft daylight.",
        composition:
            "Use an editorial asymmetric composition with generous negative space and a restrained premium visual hierarchy."
    },
    {
        name: "SCULPTURAL STUDIO",
        environment:
            "A sculptural studio environment featuring restrained geometric architectural forms, soft directional lighting and elegant material transitions.",
        composition:
            "Use a sculptural composition with intentional depth, controlled shadows and balanced visual weight."
    },
    {
        name: "CONTEMPORARY COLOR FIELD",
        environment:
            "A contemporary studio with layered color fields, subtle tonal transitions and refined diffused lighting.",
        composition:
            "Use bold but controlled color blocking, clear separation and a deliberate visual hierarchy."
    },
    {
        name: "NATURAL LIGHT EDITORIAL",
        environment:
            "A sophisticated natural-light environment with soft daylight, subtle organic material textures and realistic environmental depth.",
        composition:
            "Use an editorial composition with natural depth, believable material interaction and restrained styling."
    },
    {
        name: "ARCHITECTURAL LUXURY",
        environment:
            "A contemporary architectural environment with refined matte surfaces, subtle dimensional layers and carefully shaped studio illumination.",
        composition:
            "Use architectural framing, precise spatial balance and understated premium styling."
    }
];

export function createLocalCreativeFallback(
    input: DirectionInput
): CreativeDesignPlan {

    const {
        product,
        geometry,
        dna,
        style,
        history,
        referenceIntelligence,
        photographyRules
    } = input;

    if (!product.title?.trim()) {
        throw new Error(
            "Local fallback requires a verified product title."
        );
    }

    if (!geometry.available ||
        !Number.isFinite(geometry.aspectRatio) ||
        geometry.aspectRatio! <= 0) {
        throw new Error(
            "Local fallback requires measured product geometry."
        );
    }

    if (!dna || !Array.isArray(dna.suggestedEnvironmentColors) ||
        dna.suggestedEnvironmentColors.length === 0) {
        throw new Error(
            "Local fallback requires product visual DNA."
        );
    }

    const seed = stableHash([
        product.id,
        product.title,
        history.slice(0, 1000),
        referenceIntelligence.slice(0, 500),
        style
    ].join("|"));

    const direction = DIRECTIONS[
        seed % DIRECTIONS.length
    ];

    const palette = [
        ...new Set(
            dna.suggestedEnvironmentColors
                .filter(color => /^#[0-9a-f]{6}$/i.test(color))
                .map(color => color.toUpperCase())
        )
    ].slice(0, 6);

    if (palette.length === 0) {
        throw new Error(
            "Local fallback could not establish a valid palette."
        );
    }

    const titleWords = product.title.trim().split(/\s+/);

    const headline = titleWords.slice(0, 8).join(" ");

    const typographyEnabled =
        headline.length <= 140 &&
        titleWords.length > 0;

    const fontColor =
        dna.averageBrightness > 0.55
            ? "#111111"
            : "#F5F4F1";

    const visualStyle =
        style === "BOLD_DRAMATIC"
            ? "Increase visual contrast through lighting and environmental depth without altering product colors."
            : style === "SOFT_ELEGANT"
                ? "Use softer lighting transitions, refined materials and restrained visual contrast."
                : "Use independent art direction guided by product evidence.";

    const paletteDescription = palette.join(", ");

    const backgroundPrompt = [
        direction.environment,
        "Environmental palette derived from measured product colors: " +
            paletteDescription + ".",
        visualStyle,
        "Use believable physical materials, realistic shadows and coherent light direction.",
        "Preserve a clean, unobstructed central staging area.",
        "Reserve a quiet negative-space region on the left for possible advertising typography.",
        "Square advertising composition.",
        "No products, packaging, labels, logos, text, watermarks or unrelated merchandise."
    ].join(" ").slice(0, 950);

    const result: CreativeDesignPlan = {
        concept: direction.name,

        creativeApproach:
            "Locally generated product-aware advertising direction using measured visual evidence.",

        backgroundPrompt,

        composition:
            direction.composition,

        typographyDirection:
            typographyEnabled
                ? "Use a restrained, highly legible editorial hierarchy with strong contrast and clear spacing."
                : "Photography-led composition without advertising typography.",

        graphicDirection:
            "Avoid unnecessary decorative elements. Preserve visual clarity and product recognition.",

        brandingDirection:
            "Maintain a restrained premium visual language. Never invent brand marks or alter original packaging.",

        palette,

        product: {
            rotationDegrees: 0,
            centerX: 0.58,
            centerY: 0.55,
            prominence: 0.55,
            supportMode: "UPRIGHT",
            supportDescription:
                "A stable, broad, matte architectural support surface with a believable contact area and natural contact shadow."
        },

        typography: {
            enabled: typographyEnabled,
            headline: typographyEnabled ? headline : "",
            subheadline: "",
            fontFamily: "Poppins",
            fontColor,
            alignment: "LEFT"
        },

        cta: typographyEnabled ? "Shop Now" : "",

        layout: {
            cameraView: "FRONTAL",
            copyRegion: {
                x: 0.05,
                y: 0.24,
                width: 0.35,
                height: 0.42
            },
            headlineSize: 0.065,
            supportingSize: 0.032,
            salesRationale:
                "A clear product-first arrangement with measured product geometry and a reserved copy region."
        },

        graphics: {
            callouts: []
        },

        originalityDirection:
            "Generate an independent visual treatment. Do not reproduce existing reference layouts or repeat decorative combinations unnecessarily."
    };

    console.log(
        "[LOCAL CREATIVE FALLBACK V1]",
        JSON.stringify({
            productId: product.id,
            concept: result.concept,
            palette,
            typographyEnabled,
            geometryAspectRatio: geometry.aspectRatio,
            referenceAvailable: Boolean(referenceIntelligence),
            photographyRulesAvailable: Boolean(photographyRules)
        })
    );

    return result;
}
