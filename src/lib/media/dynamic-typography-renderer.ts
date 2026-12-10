// PROFESSIONAL_GRAPHIC_DESIGN_V1
import { resolveAdvertisingGraphics } from "./advertising-graphics";
// CREATIVE_PREFLIGHT_V1
// UNIVERSAL_ADAPTIVE_LAYOUT_V1
import { freeCopyRegions } from "./universal-adaptive-layout";
import "server-only";

import path from "node:path";
import { readFile } from "node:fs/promises";
import * as opentype from "opentype.js";
import sharp from "sharp";
import { assertAdvertisingCopy } from "./advertising-copy-validator";

import type {
    CreativeDesignPlan
} from "./creative-design-planner";

type Rectangle = {
    x: number;
    y: number;
    width: number;
    height: number;
};

type Font = ReturnType<typeof opentype.parse>;

const fontCache = new Map<string, Font>();

async function loadFont(family: string): Promise<Font> {

    const fonts: Record<string, string> = {
        "Poppins": "poppins/Poppins-Regular.ttf",
        "DM Serif Display":
            "dmserifdisplay/DMSerifDisplay-Regular.ttf",
        "Bebas Neue": "bebasneue/BebasNeue-Regular.ttf"
    };

    const relativePath = fonts[family];

    if (!relativePath) {
        throw new Error("Unsupported font family");
    }

    const existing = fontCache.get(family);

    if (existing) return existing;

    const file = path.join(
        process.cwd(),
        ".local-media",
        "fonts",
        relativePath
    );

    const buffer = await readFile(file);

    const font = opentype.parse(
        Uint8Array.from(buffer).buffer
    );

    fontCache.set(family, font);

    console.log("[TYPOGRAPHY] Loaded font:", family);

    return font;
}

function overlaps(
    a: Rectangle,
    b: Rectangle
): boolean {

    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

function wrapText(
    text: string,
    font: Font,
    size: number,
    width: number
): string[] | null {

    const lines: string[] = [];
    let current = "";

    for (const word of text.trim().split(/\s+/)) {

        if (font.getAdvanceWidth(word, size) > width) {
            return null;
        }

        const next = current
            ? current + " " + word
            : word;

        if (font.getAdvanceWidth(next, size) > width) {

            lines.push(current);
            current = word;

        } else {

            current = next;
        }
    }

    if (current) lines.push(current);

    return lines;
}

function glyphData(
    glyph: ReturnType<Font["getPath"]>
): string {

    return glyph.commands.map(command => {

        switch (command.type) {

            case "M":
            case "L":
                return `${command.type} ${command.x} ${command.y}`;

            case "C":
                return `C ${command.x1} ${command.y1} ${command.x2} ${command.y2} ${command.x} ${command.y}`;

            case "Q":
                return `Q ${command.x1} ${command.y1} ${command.x} ${command.y}`;

            case "Z":
                return "Z";

            default:
                throw new Error("Unsupported font path");
        }

    }).join(" ");
}

function luminance(
    r: number,
    g: number,
    b: number
): number {

    const values = [r, g, b].map(value => {

        const c = value / 255;

        return c <= 0.04045
            ? c / 12.92
            : Math.pow((c + 0.055) / 1.055, 2.4);
    });

    return (
        values[0] * 0.2126 +
        values[1] * 0.7152 +
        values[2] * 0.0722
    );
}

function colorLuminance(color: string) {

    return luminance(
        parseInt(color.slice(1, 3), 16),
        parseInt(color.slice(3, 5), 16),
        parseInt(color.slice(5, 7), 16)
    );
}

// Shared glyph fitting: the preflight and final renderer use identical metrics.
function fitStructuredCopy(font: Font, plan: CreativeDesignPlan, region: Rectangle, width: number) {
    const layout = plan.layout;
    if (!layout) return null;
    const headline = plan.typography.headline.trim();
    const supporting = plan.typography.subheadline.trim();
    const cta = plan.cta.trim();
    const callouts = plan.graphics?.callouts || [];
    if ([...headline, ...supporting, ...cta, ...callouts.join("")].some(c => !/\s/u.test(c) && font.charToGlyphIndex(c) === 0)) return null;
        // AUTONOMOUS_TYPOGRAPHY_V5B

    const headlineMinimum = Math.round(width * .032);
    const supportingMinimum = Math.round(width * .023);

    const preferredHeadline = Math.max(
        headlineMinimum,
        Math.round(width * layout.headlineSize)
    );

    const preferredSupporting = Math.max(
        supportingMinimum,
        Math.round(width * layout.supportingSize)
    );

    const sizes = (preferred:number, minimum:number) =>
        [...new Set(
            Array.from({length:9}, (_,i) =>
                Math.round(
                    preferred-(preferred-minimum)*i/8
                )
            )
        )];

    const combinations = sizes(
        preferredHeadline,
        headlineMinimum
    ).flatMap(hs =>
        sizes(
            preferredSupporting,
            supportingMinimum
        )
        .filter(ss => hs > ss)
        .map(ss => ({
            hs,
            ss,
            cost:
                2*(preferredHeadline-hs)/preferredHeadline +
                (preferredSupporting-ss)/preferredSupporting
        }))
    ).sort((a,b)=>a.cost-b.cost);

    for(const {hs,ss} of combinations) {
                    if (hs <= ss) continue;
                    const blocks=[{text:headline,size:hs},...(supporting?[{text:supporting,size:ss}]:[]),...callouts.map(text=>({text,size:ss})),...(cta?[{text:cta,size:ss}]:[])];
                    const gap=Math.round(width*.018);
                    const inset=Math.round(width*.012);
                    const wrapped=blocks.map(b=>({...b,lines:wrapText(b.text,font,b.size,region.width-2*inset)}));
                    if(wrapped.some(b=>!b.lines || b.lines.length===0)) continue;
                    const total=wrapped.reduce((sum,b)=>sum+(b.lines?.length||0)*b.size*1.25,0)+gap*(wrapped.length-1);
                    if(total+2*inset>region.height) continue;
                    let y=region.y+(region.height-total)/2;
                    const paths:string[]=[];
                    let valid=true;
                    for(const b of wrapped) {
                        for(const line of b.lines || []) {
                            const advance=font.getAdvanceWidth(line,b.size);
                            const x=plan.typography.alignment==="CENTER"?region.x+(region.width-advance)/2:plan.typography.alignment==="RIGHT"?region.x+region.width-inset-advance:region.x+inset;
                            const glyph=font.getPath(line,x,y+b.size,b.size);
                            const bb=glyph.getBoundingBox();
                            if(bb.x1<region.x||bb.y1<region.y||bb.x2>region.x+region.width||bb.y2>region.y+region.height) valid=false;
                            paths.push(glyphData(glyph));
                            y+=b.size*1.25;
                        }
                        y+=gap;
                    }
                    if(!valid) continue;
                    return { paths, hs, ss };
    }
    return null;
}

// No network or generated background needed. Actual contrast/support must be checked later.
export async function preflightAdvertisingTypography(
    plan: CreativeDesignPlan,
    product: Rectangle,
    verifiedTitle: string,
    verifiedDescription: string = ""
): Promise<{
    status: "NOT_REQUIRED"
} | {
    status: "PASS";
    region: Rectangle;
    headlinePixels: number;
    supportingPixels: number;
}> {

    if (!plan.typography.enabled) {
        return { status: "NOT_REQUIRED" as const };
    }

    if (!plan.layout) {
        throw new Error("Creative preflight: structured layout missing");
    }

    assertAdvertisingCopy(
        {
            headline: plan.typography.headline,
            subheadline: plan.typography.subheadline,
            cta: plan.cta
        },
        verifiedTitle,
        verifiedDescription
    );

    const font = await loadFont(plan.typography.fontFamily);

    const preferred = plan.layout.copyRegion;
    const candidates = [
        preferred,
        ...freeCopyRegions(product, preferred)
    ];

    const size = 1080;
    const pad = Math.round(size * 0.035);

    const blocked = {
        x: Math.floor(product.x * size) - pad,
        y: Math.floor(product.y * size) - pad,
        width: Math.ceil(product.width * size) + 2 * pad + 2,
        height: Math.ceil(product.height * size) + 2 * pad + 2
    };

    function tryFit() {

        for (const candidate of candidates) {

            const region = {
                x: Math.round(candidate.x * size),
                y: Math.round(candidate.y * size),
                width: Math.round(candidate.width * size),
                height: Math.round(candidate.height * size)
            };

            if (
                region.x < 0 ||
                region.y < 0 ||
                region.width <= 0 ||
                region.height <= 0 ||
                region.x + region.width > size ||
                region.y + region.height > size ||
                overlaps(region, blocked)
            ) {
                continue;
            }

            const fit = fitStructuredCopy(
                font,
                plan,
                region,
                size
            );

            if (!fit) continue;

            plan.layout!.copyRegion = candidate;

            return {
                status: "PASS" as const,
                region: candidate,
                headlinePixels: fit.hs,
                supportingPixels: fit.ss
            };
        }

        return null;
    }

    let result = tryFit();

    if (result) return result;

    // ADAPTIVE_COPY_RECOVERY_V1
    // Preserve the headline. Remove optional elements progressively.

    if (plan.graphics?.callouts.length) {

        console.warn(
            "[TYPOGRAPHY RECOVERY] Removing optional callouts"
        );

        plan.graphics.callouts = [];

        result = tryFit();

        if (result) return result;
    }

    if (plan.typography.subheadline.trim()) {

        console.warn(
            "[TYPOGRAPHY RECOVERY] Removing supporting copy to preserve headline readability"
        );

        plan.typography.subheadline = "";

        result = tryFit();

        if (result) return result;
    }

    if (plan.cta.trim()) {

        console.warn(
            "[TYPOGRAPHY RECOVERY] Removing CTA because available space is insufficient"
        );

        plan.cta = "";

        result = tryFit();

        if (result) return result;
    }

        // UNIVERSAL_HEADLINE_PRESERVATION_V1
    // Never silently shorten an approved headline using product-title fragments.
    // Preserve complete copy and fail clearly if no safe layout can fit it.
    throw new Error(
        "Creative preflight: complete approved headline cannot fit available regions at readable font sizes. No headline truncation was permitted. Background generation not started."
    );
}// Optional graphics are composited BEFORE shadows and authentic product pixels.
export async function renderAdvertisingBackgroundGraphics(plan:CreativeDesignPlan,width:number,height:number,title:string,description:string):Promise<Buffer|null> {
    const g=resolveAdvertisingGraphics(plan.graphics,plan.typography.enabled,title,description,[plan.typography.headline,plan.typography.subheadline,plan.cta]);
    const parts:string[]=[];
    if(g.accent){
        const {region:r,color,opacity,shape}=g.accent;
        const x=r.x*width,y=r.y*height,w=r.width*width,h=r.height*height;
        parts.push(shape==="ELLIPSE"?`<ellipse cx="${x+w/2}" cy="${y+h/2}" rx="${w/2}" ry="${h/2}" fill="${color}" opacity="${opacity}"/>`:`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" opacity="${opacity}"/>`);
    }
    if(g.backgroundText){
        const {text,region:r,color,opacity}=g.backgroundText;
        const font=await loadFont(plan.typography.fontFamily);
        if([...text].some(c=>!/\s/u.test(c)&&font.charToGlyphIndex(c)===0))throw new Error("Graphic preflight: unsupported decorative glyph");
        const base=font.getPath(text,0,0,100),bb=base.getBoundingBox();
        const bw=bb.x2-bb.x1,bh=bb.y2-bb.y1;
        if(!Number.isFinite(bw)||!Number.isFinite(bh)||bw<=0||bh<=0)throw new Error("Graphic preflight: invalid decorative glyph bounds");
        const scale=Math.min(r.width*width*.96/bw,r.height*height*.96/bh);
        const x=r.x*width+(r.width*width-bw*scale)/2-bb.x1*scale;
        const y=r.y*height+(r.height*height-bh*scale)/2-bb.y1*scale;
        parts.push(`<path d="${glyphData(base)}" transform="translate(${x} ${y}) scale(${scale})" fill="${color}" opacity="${opacity}"/>`);
    }
    return parts.length?Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`):null;
}

export async function renderDynamicTypography(
    scene: Buffer,
    plan: CreativeDesignPlan,
    protectedArea: Rectangle,
    verifiedProductTitle: string,
    verifiedProductDescription: string = "",
    repair: { avoidRegion?: Rectangle; onLayout?: (region: Rectangle) => void } = {}
): Promise<Buffer | null> {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false"
    ) {
        throw new Error(
            "Typography requires safe development mode"
        );
    }

    if (!plan.typography.enabled) {

        console.log(
            "[TYPOGRAPHY] Photography-only concept selected"
        );

        return null;
    }

    const font = await loadFont(
        plan.typography.fontFamily
    );

    const metadata = await sharp(scene).metadata();

    const width = metadata.width || 1080;
    const height = metadata.height || 1080;

    if (
        ![
            protectedArea.x,
            protectedArea.y,
            protectedArea.width,
            protectedArea.height
        ].every(Number.isFinite) ||
        protectedArea.width <= 0 ||
        protectedArea.height <= 0
    ) {
        throw new Error("Invalid product boundaries");
    }

    const padding = Math.round(width * 0.035);

    const blocked: Rectangle = {
        x: protectedArea.x - padding,
        y: protectedArea.y - padding,
        width: protectedArea.width + padding * 2,
        height: protectedArea.height + padding * 2
    };

    // ADVERTISING_COPY_INTELLIGENCE_V82B1: same validation as planner.
    const headline = plan.typography.headline.trim();
    const supporting = plan.typography.subheadline.trim();
    const cta = plan.cta.trim();
    assertAdvertisingCopy({ headline, subheadline: supporting, cta }, verifiedProductTitle, verifiedProductDescription);

    for (const callout of plan.graphics?.callouts || []) assertAdvertisingCopy({headline:callout,subheadline:"",cta:""},verifiedProductTitle,verifiedProductDescription);
    // V82B_LAYOUT: render an entire evidence-supported copy hierarchy.
    if (plan.layout) {
        const layout = plan.layout;
        const r = layout.copyRegion;
        const preferred = {x:Math.round(r.x*width), y:Math.round(r.y*height), width:Math.round(r.width*width), height:Math.round(r.height*height)};
        const regions = [preferred, ...freeCopyRegions({x:protectedArea.x/width,y:protectedArea.y/height,width:protectedArea.width/width,height:protectedArea.height/height}, r).map(a=>({x:Math.round(a.x*width),y:Math.round(a.y*height),width:Math.round(a.width*width),height:Math.round(a.height*height)}))];
        // A repair explores different free areas of the same dimensions.
        if (repair.avoidRegion) {
            for (let y=Math.round(height*.04); y+preferred.height<=height*.96; y+=Math.round(height*.08)) {
                for (let x=Math.round(width*.04); x+preferred.width<=width*.96; x+=Math.round(width*.08)) regions.push({...preferred,x,y});
            }
        }
        const safe = regions.filter(r => r.x>=0 && r.y>=0 && r.x+r.width<=width && r.y+r.height<=height && !overlaps(r,blocked) && (!repair.avoidRegion || !overlaps(r,repair.avoidRegion)));
        for (const region of safe) {
            const sample = await sharp(scene).extract({left:region.x,top:region.y,width:region.width,height:region.height}).resize(24,24).removeAlpha().toColourspace("srgb").raw().toBuffer();
            const levels:number[]=[];
            for(let i=0;i<sample.length;i+=3) levels.push(luminance(sample[i],sample[i+1],sample[i+2]));
            for (const color of [...new Set([plan.typography.fontColor,"#FFFFFF","#111111"])]) {
                const l=colorLuminance(color);
                const ratios=levels.map(v=>(Math.max(v,l)+.05)/(Math.min(v,l)+.05)).sort((a,b)=>a-b);
                if(ratios[Math.floor(ratios.length*.05)]<4.5) continue;
                const fit = fitStructuredCopy(font, plan, region, width);
                if (!fit) continue;
                const {hs, ss} = fit;
                const paths = fit.paths.map(d => `<path d="${d}" fill="${color}"/>`);
                    repair.onLayout?.({...region});
                    console.log("[V82B LAYOUT] Rendered copy hierarchy", {region, headline, supporting, cta, headlineSize:hs, supportingSize:ss});
                    return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${paths.join("")}</svg>`);
            }
        }
        console.warn("[V82B LAYOUT] No safe structured copy region. Trying adaptive fallback.");
    }

    const margin = Math.round(width * 0.045);
    const bottomLimit = Math.floor(height * 0.87);
    const step = Math.max(1, Math.round(width * 0.03));

    const regions: Rectangle[] = [];

    for (const w of [0.20, 0.25, 0.30, 0.35, 0.45, 0.55, 0.70]) {

        for (const h of [0.14, 0.18, 0.23, 0.32, 0.42]) {

            const rw = Math.round(width * w);
            const rh = Math.round(height * h);

            for (
                let x = margin;
                x + rw <= width - margin;
                x += step
            ) {

                for (
                    let y = margin;
                    y + rh <= bottomLimit;
                    y += step
                ) {

                    const region = {
                        x,
                        y,
                        width: rw,
                        height: rh
                    };

                    const previous = repair.avoidRegion;
                    const intersection = previous ?
                        Math.max(0, Math.min(region.x + region.width, previous.x + previous.width) - Math.max(region.x, previous.x)) *
                        Math.max(0, Math.min(region.y + region.height, previous.y + previous.height) - Math.max(region.y, previous.y)) : 0;
                    const repeatsLayout = previous && intersection >= 0.5 * Math.min(region.width * region.height, previous.width * previous.height);
                    if (!overlaps(region, blocked) && !repeatsLayout) {

                        regions.push(region);
                    }
                }
            }
        }
    }

    regions.sort(
        (a, b) =>
            b.width * b.height -
            a.width * a.height
    );

    let best: {
        region: Rectangle;
        lines: string[];
        color: string;
        size: number;
        score: number;
    } | undefined;

    // Repair considers a wider distribution of safe regions, not a fixed position.
    const candidates = repair.avoidRegion && regions.length > 100
        ? Array.from({ length: 100 }, (_, i) => regions[Math.floor(i * regions.length / 100)])
        : regions.slice(0, repair.avoidRegion ? 100 : 40);
    for (const region of candidates) {

        const sample = await sharp(scene)
            .extract({
                left: region.x,
                top: region.y,
                width: region.width,
                height: region.height
            })
            .resize(20, 20)
            .removeAlpha()
            .toColourspace("srgb")
            .raw()
            .toBuffer();

        const levels: number[] = [];

        for (let i = 0; i < sample.length; i += 3) {

            levels.push(
                luminance(
                    sample[i],
                    sample[i + 1],
                    sample[i + 2]
                )
            );
        }

        const colors = [
            plan.typography.fontColor,
            "#FFFFFF",
            "#111111"
        ].filter(color =>
            /^#[0-9a-f]{6}$/i.test(color)
        );

        for (const color of colors) {

            const light = colorLuminance(color);

            const ratios = levels.map(level =>
                (Math.max(light, level) + 0.05) /
                (Math.min(light, level) + 0.05)
            ).sort((a, b) => a - b);

            const contrast =
                ratios[Math.floor(ratios.length * 0.1)];

            if (contrast < 4.5) continue;
            // COMPLETE_COPY_HIERARCHY_V5C
            if (plan.layout) {
                const fit = fitStructuredCopy(
                    font, plan, region, width
                );

                if (fit) {
                    repair.onLayout?.({...region});

                    const paths = fit.paths.map(
                        d => `<path d="${d}" fill="${color}"/>`
                    );

                    console.log(
                        "[TYPOGRAPHY V5C] Complete copy hierarchy recovered",
                        {
                            region,
                            headlineSize: fit.hs,
                            supportingSize: fit.ss
                        }
                    );

                    return Buffer.from(
                        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${paths.join("")}</svg>`
                    );
                }

                continue;
            }


            for (
                let size = Math.round(width * 0.085);
                size >= Math.round(width * 0.032);
                size -= 4
            ) {

                const lines = wrapText(
                    headline,
                    font,
                    size,
                    region.width * 0.88
                );

                if (
                    !lines ||
                    lines.length > 5 ||
                    lines.length * size * 1.22 >
                        region.height * 0.82
                ) {
                    continue;
                }

                const mean = levels.reduce((sum, level) => sum + level, 0) / levels.length;
                const variation = Math.sqrt(levels.reduce((sum, level) => sum + (level - mean) ** 2, 0) / levels.length);
                const score =
                    size +
                    contrast * 4 -
                    (repair.avoidRegion ? variation * 100 + region.width * region.height / (width * height) * 25 : 0) -
                    lines.length * 2 +
                    (
                        color === plan.typography.fontColor
                            ? 1
                            : 0
                    );

                if (!best || score > best.score) {

                    best = {
                        region,
                        lines,
                        color,
                        size,
                        score
                    };
                }

                break;
            }
        }
    }

    // TYPOGRAPHY ENGINE V2

    let panelColor: string | undefined;

    if (!best) {

        console.log(
            "[TYPOGRAPHY V2] Searching adaptive graphic layouts"
        );

        const palette = [...plan.palette].filter(color =>
            /^#[0-9a-f]{6}$/i.test(color)
        );

        const preferredTextColor =
            plan.typography.fontColor;

        let chosenColors: {
            background: string;
            foreground: string;
            score: number;
        } | undefined;

        for (const background of palette) {

            for (const foreground of [
                preferredTextColor,
                "#FFFFFF",
                "#111111"
            ]) {

                if (!/^#[0-9a-f]{6}$/i.test(foreground)) {
                    continue;
                }

                const a = colorLuminance(background);
                const b = colorLuminance(foreground);

                const contrast =
                    (Math.max(a, b) + 0.05) /
                    (Math.min(a, b) + 0.05);

                if (contrast < 4.5) continue;

                const score =
                    contrast +
                    (foreground === preferredTextColor ? 2 : 0) +
                    (plan.palette.includes(background) ? 2 : 0);

                if (
                    !chosenColors ||
                    score > chosenColors.score
                ) {

                    chosenColors = {
                        background,
                        foreground,
                        score
                    };
                }
            }
        }

        const headlineOptions = [headline];

        if (chosenColors) {

            for (const candidate of [
                ...new Set(headlineOptions)
            ]) {

                for (const region of regions) {
                    // A fallback panel is a small readability aid, not the ad.
                    if (region.width * region.height > width * height * 0.12) continue;
                    if (plan.layout) {
                        const fit = fitStructuredCopy(
                            font, plan, region, width
                        );

                        if (!fit) continue;

                        const panel =
                            `<rect x="${region.x}" y="${region.y}" width="${region.width}" height="${region.height}" rx="${Math.round(width*.008)}" fill="${chosenColors.background}"/>`;

                        const paths = fit.paths.map(
                            d => `<path d="${d}" fill="${chosenColors.foreground}"/>`
                        );

                        repair.onLayout?.({...region});

                        console.log(
                            "[TYPOGRAPHY V5C] Complete hierarchy recovered with graphic panel"
                        );

                        return Buffer.from(
                            `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${panel}${paths.join("")}</svg>`
                        );
                    }

                    for (
                        let size = Math.round(width * 0.075);
                        size >= Math.round(width * 0.028);
                        size -= 4
                    ) {

                        const lines = wrapText(
                            candidate,
                            font,
                            size,
                            region.width * 0.82
                        );

                        if (
                            !lines ||
                            lines.length > 4 ||
                            lines.length * size * 1.22 >
                                region.height * 0.72
                        ) {
                            continue;
                        }

                        const score =
                            size - lines.length * 3 -
                            80 * region.width * region.height / (width * height);

                        if (!best || score > best.score) {

                            best = {
                                region,
                                lines,
                                color: chosenColors.foreground,
                                size,
                                score
                            };

                            panelColor =
                                chosenColors.background;
                        }

                        break;
                    }
                }

                if (best) break;
            }
        }

        if (best && panelColor) {

            console.log(
                "[TYPOGRAPHY V2] Adaptive graphic panel selected"
            );

            console.log(
                "[TYPOGRAPHY V2] Panel color:",
                panelColor
            );
        }
    }

    if (!best) {

        console.warn(
            "[TYPOGRAPHY] No safe readable layout available"
        );

        return null;
    }

    const {
        region,
        lines,
        color,
        size
    } = best;

    const lineHeight = size * 1.22;

    const startY =
        region.y +
        (region.height - lines.length * lineHeight) / 2 +
        size;

    const paths: string[] = [];

    if (panelColor) {

        const radius = Math.round(width * 0.008);

        paths.push(
            `<rect x="${region.x}"
                y="${region.y}"
                width="${region.width}"
                height="${region.height}"
                rx="${radius}"
                fill="${panelColor}"/>`
        );

        console.log(
            "[TYPOGRAPHY V2] Graphic panel rendered"
        );
    }

    for (let i = 0; i < lines.length; i++) {

        const text = lines[i];

        const advance = font.getAdvanceWidth(
            text,
            size
        );

        let x = region.x + region.width * 0.06;

        if (plan.typography.alignment === "CENTER") {

            x = region.x +
                (region.width - advance) / 2;

        } else if (
            plan.typography.alignment === "RIGHT"
        ) {

            x = region.x +
                region.width * 0.94 -
                advance;
        }

        const glyph = font.getPath(
            text,
            x,
            startY + i * lineHeight,
            size
        );

        const bounds = glyph.getBoundingBox();

        if (
            bounds.x1 < region.x ||
            bounds.y1 < region.y ||
            bounds.x2 > region.x + region.width ||
            bounds.y2 > region.y + region.height
        ) {

            console.warn(
                "[TYPOGRAPHY] Text exceeds safe boundaries"
            );

            return null;
        }

        paths.push(
            `<path d="${glyphData(glyph)}" fill="${color}"/>`
        );
    }

    repair.onLayout?.({ ...region });

    console.log(
        "[TYPOGRAPHY] Selected layout:",
        region
    );

    console.log(
        "[TYPOGRAPHY] Font size:",
        size
    );

    console.log(
        "[TYPOGRAPHY] Font color:",
        color
    );

    console.log(
        "[TYPOGRAPHY] Product overlap protection: PASS"
    );

    return Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg"
            width="${width}"
            height="${height}"
            viewBox="0 0 ${width} ${height}">
            ${paths.join("\n")}
        </svg>`
    );
}
