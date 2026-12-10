import "server-only";
import sharp from "sharp";

export interface ProductColor {
    hex: string;
    rgb: [number, number, number];
    percentage: number;
}

export interface ProductVisualDNA {
    version: string;
    dominantColors: ProductColor[];
    dominantColor: string;
    averageBrightness: number;
    averageSaturation: number;
    colorTemperature: string;
    visualContrast: string;
    foregroundCoverage: number;
    paletteConfidence: string;
    suggestedEnvironmentColors: string[];
    source: string;
}

function clamp(value: number): number {
    return Math.max(0, Math.min(255, Math.round(value)));
}

function toHex(r: number, g: number, b: number): string {
    return "#" + [r, g, b]
        .map(value => clamp(value).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
}

function blend(
    color: [number, number, number],
    target: [number, number, number],
    amount: number
): string {
    return toHex(
        color[0] * (1 - amount) + target[0] * amount,
        color[1] * (1 - amount) + target[1] * amount,
        color[2] * (1 - amount) + target[2] * amount
    );
}

export async function analyzeProductVisualDNA(
    originalProduct: Buffer,
    transparentProduct?: Buffer
): Promise<ProductVisualDNA> {

    const source = transparentProduct ?? originalProduct;

    const { data, info } = await sharp(source, {
        limitInputPixels: 25000000
    })
        .rotate()
        .resize({
            width: 240,
            height: 240,
            fit: "inside",
            withoutEnlargement: true
        })
        .toColourspace("srgb")
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

    const buckets = new Map<string, {
        r: number;
        g: number;
        b: number;
        count: number;
    }>();

    let total = 0;
    let brightness = 0;
    let saturation = 0;
    let warmth = 0;
    let lightnessSquared = 0;

    for (let i = 0; i < data.length; i += 4) {

        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];

        if (a < 220) continue;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);

        // Without a segmented foreground, near-white
        // pixels may belong to the original backdrop.
        if (
            !transparentProduct &&
            min > 245 &&
            max - min < 10
        ) {
            continue;
        }

        const key = [
            Math.floor(r / 32),
            Math.floor(g / 32),
            Math.floor(b / 32)
        ].join(":");

        const bucket = buckets.get(key) ?? {
            r: 0,
            g: 0,
            b: 0,
            count: 0
        };

        bucket.r += r;
        bucket.g += g;
        bucket.b += b;
        bucket.count++;

        buckets.set(key, bucket);

        const luminance =
            (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

        brightness += luminance;
        lightnessSquared += luminance * luminance;
        saturation += max === 0 ? 0 : (max - min) / max;
        warmth += r - b;

        total++;
    }

    if (total < 25) {
        throw new Error(
            "Insufficient visible product pixels for visual analysis."
        );
    }

    const colors: ProductColor[] = [...buckets.values()]
        .sort((a, b) => b.count - a.count)
        .slice(0, 8)
        .map(bucket => {

            const rgb: [number, number, number] = [
                clamp(bucket.r / bucket.count),
                clamp(bucket.g / bucket.count),
                clamp(bucket.b / bucket.count)
            ];

            return {
                hex: toHex(...rgb),
                rgb,
                percentage: Number(
                    (bucket.count / total * 100).toFixed(2)
                )
            };
        });

    const primary = colors[0].rgb;

    const accent = colors.find(color => {
        const max = Math.max(...color.rgb);
        const min = Math.min(...color.rgb);
        return max - min > 35 &&
            color.percentage >= 2;
    })?.rgb ?? primary;

    const meanBrightness = brightness / total;
    const meanSaturation = saturation / total;
    const meanWarmth = warmth / total;

    const contrast = Math.sqrt(
        Math.max(
            0,
            lightnessSquared / total -
            meanBrightness * meanBrightness
        )
    );

    const neutral: [number, number, number] =
        [245, 244, 241];

    const dark: [number, number, number] =
        [24, 25, 27];

    const environmentColors = [
        blend(primary, neutral, 0.85),
        blend(accent, neutral, 0.65),
        blend(accent, neutral, 0.35),
        blend(accent, dark, 0.65),
        toHex(...neutral),
        toHex(...dark)
    ];

    const result: ProductVisualDNA = {
        version: "1.0",
        dominantColors: colors,
        dominantColor: colors[0].hex,
        averageBrightness: Number(
            meanBrightness.toFixed(3)
        ),
        averageSaturation: Number(
            meanSaturation.toFixed(3)
        ),
        colorTemperature:
            meanWarmth > 15
                ? "WARM_COLOR_BIAS"
                : meanWarmth < -15
                ? "COOL_COLOR_BIAS"
                : "NEUTRAL_COLOR_BIAS",
        visualContrast:
            contrast > 0.30
                ? "HIGH"
                : contrast > 0.15
                ? "MEDIUM"
                : "LOW",
        foregroundCoverage: Number(
            (total / (info.width * info.height)).toFixed(3)
        ),
        paletteConfidence:
            transparentProduct
                ? "FOREGROUND_MASK_BASED"
                : "BACKGROUND_EXCLUSION_HEURISTIC",
        suggestedEnvironmentColors:
            [...new Set(environmentColors)],
        source: transparentProduct
            ? "SEGMENTED_PRODUCT_PIXELS"
            : "ORIGINAL_PRODUCT_PIXELS"
    };

    console.log(
        "[PRODUCT VISUAL DNA]",
        JSON.stringify(result)
    );

    return result;
}

export function buildProductVisualGuidance(
    dna: ProductVisualDNA
): string {

    return [
        "PRODUCT VISUAL DNA V1",
        "These colors were measured from product image pixels.",
        "Use them as evidence, not a fixed design template.",
        "Never recolor or modify the original product.",
        "Adapt background, props, typography and graphics.",
        "Maintain sufficient contrast around the product.",
        "Choose harmonious, restrained environmental colors.",
        "Use visual analysis to identify actual product materials.",
        "Color bias does not establish physical lighting temperature.",
        "Do not assume measured colors describe the light source.",
        JSON.stringify(dna)
    ].join("\n");
}