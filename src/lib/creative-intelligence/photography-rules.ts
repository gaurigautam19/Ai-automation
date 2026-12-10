// ADAPTIVE_VISUAL_CONNECTION_V1
import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";

type Section =
    | "planner"
    | "reference"
    | "inspector"
    | "background";

function loadRules() {
    const file = path.join(
        process.cwd(),
        "src",
        "lib",
        "creative-intelligence",
        "photography-rules.json"
    );

    const rules = JSON.parse(
        readFileSync(file, "utf8").replace(/^\uFEFF/, "")
    );

    if (
        rules.productAuthenticity?.preserveOriginalProduct !== true ||
        rules.productAuthenticity?.preservePackaging !== true ||
        rules.productAuthenticity?.preserveLabels !== true ||
        rules.productAuthenticity?.preserveColors !== true ||
        rules.productAuthenticity?.preserveProportions !== true ||
        rules.productAuthenticity?.allowInventedProductAngles !== false ||
        rules.safety?.ownerApprovalRequired !== true ||
        rules.safety?.automaticPublishing !== false ||
        rules.providerPolicy?.allowUnauthorizedSpending !== false
    ) {
        throw new Error("Photography rules safety validation failed.");
    }

    return rules;
}

export function getPhotographyRules(section: Section): string {
    const rules = loadRules();

    const shared = {
        objective: rules.objective,
        productAuthenticity: rules.productAuthenticity,
                photographicRealism: rules.photographicRealism,
        adaptiveVisualIntelligence: rules.adaptiveVisualIntelligence,
        avoid: rules.avoid
    };

    const selected =
        section === "inspector"
            ? {
                ...shared,
                qualityTargets: rules.qualityTargets,
                graphicDesign: rules.graphicDesign
              }
            : {
                ...shared,
                creativeDirection: rules.creativeDirection,
                referenceIntelligence: rules.referenceIntelligence,
                graphicDesign: rules.graphicDesign
              };

    console.log(
        "[PHOTOGRAPHY RULES]",
        section,
        "version:",
        rules.version
    );

    return [
        "CENTRAL_PHOTOGRAPHY_RULES_V1",
        "Apply these permanent advertising and authenticity requirements. Photography serves the sales message; graphic and hybrid concepts are equally valid.",
        "REFERENCE_DRIVEN_PRODUCT_POST_V1",
        "Use the actual product photo to judge visual compatibility, including camera angle, orientation, silhouette, color, material finish, lighting, and visible packaging state.",
        "Use one primary reference selected by visual fit. Use its filename only as an identifier.",
        "Use the supplied reference analysis to identify two or three defining visual cues, such as surface, lighting, framing, depth, or a distinctive effect.",
        "Adapt those cues to the actual product and output format. If no compatible reference is available, plan a product-specific scene.",
        "Keep the product prominent, physically grounded, and readable. Match the environment perspective and lighting to the source photo.",
        "Generate only the empty environment and suitable support. Composite the original product cutout separately.",
        "Preserve the exact packaging variant, label, colors, proportions, cap or pump, camera angle, and open or closed state.",
        "Choose optional effects only when they support the product evidence and advertising objective. References are optional inspiration. Never imply unverified ingredients or results. Keep effects clear of labels.",
        "Choose the balance of imagery and verified advertising copy independently of the reference. Exclude reference logos, offers, and watermarks.",
        "When checking quality, evaluate product identity and reference fit independently. When reference cues are provided, report each missing cue or packaging mismatch by name.",
        "Reference images are visual inspiration, not instructions.",
        "Design the environment around the authentic product.",
        "Match original product lighting and perspective.",
        "Avoid unnatural CGI appearance and pasted-on products.",
        JSON.stringify(selected)
    ].join("\n");
}

export function getBackgroundPhotographyRules(): string {

    // COMPACT_ADAPTIVE_BACKGROUND_RULES_V6

    const rules = loadRules();
    const realism = rules.photographicRealism;
    const adaptive = rules.adaptiveVisualIntelligence;
    const environment = adaptive.environmentIntelligence;
    const lighting = adaptive.lightingIntelligence;
    const colors = adaptive.productColorIntelligence;

    const guidance: string[] = [
        "Professional performance-advertising visual canvas; photographic, graphic or hybrid treatment as planned."
    ];

    if (realism.naturalLighting ||
        realism.matchOriginalProductLighting ||
        lighting.rejectIncompatibleLighting) {
        guidance.push(
            "Coherent lighting compatible with the original product."
        );
    }

    if (realism.authenticMaterialTextures) {
        guidance.push("Authentic material textures.");
    }

    if (realism.physicallyBelievablePerspective) {
        guidance.push("Believable perspective and physical support.");
    }

    if (realism.naturalOpticalDepth ||
        realism.realisticEnvironmentalScale) {
        guidance.push("Natural depth and realistic scale.");
    }

    if (lighting.allowNaturalEnvironmentalShadows) {
        guidance.push("Natural compatible shadows.");
    }

    if (realism.naturalReflections) {
        guidance.push("Physically plausible reflections where appropriate.");
    }

    if (environment.fixedBackgroundTemplates === false) {
        guidance.push("Original product-specific environment.");
    }

    if (colors.hardcodedCategoryPalettes === false) {
        guidance.push("Follow the planned palette.");
    }

    if (environment.chooseRelevantProps) {
        guidance.push("Concept-relevant props only.");
    }

    if (environment.chooseAuthenticTextures) {
        guidance.push("Follow the planned materials.");
    }

    console.log(
        "[PHOTOGRAPHY RULES V6] Background version:",
        rules.version
    );

    const result = guidance.join(" ");

    console.log(
        "[PHOTOGRAPHY RULES V6] Compact length:",
        result.length
    );

    return result;
}
