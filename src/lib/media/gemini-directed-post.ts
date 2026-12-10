// PROFESSIONAL_GRAPHIC_DESIGN_V1
import { renderAdvertisingBackgroundGraphics } from "./dynamic-typography-renderer";
// CREATIVE_DIAGNOSTICS_V1
import { traceCreativeStage, runCreativeTrace } from "./creative-diagnostics";
// FINAL_QUALITY_ALIGNMENT_V6
// FOREGROUND_VISUAL_DNA_V1
import { getBackgroundPhotographyRules } from "../creative-intelligence/photography-rules";
// CENTRAL_PHOTOGRAPHY_RULES_V1
import { renderDynamicTypography } from "./dynamic-typography-renderer";
import { createCreativeDesignPlan } from "./creative-design-planner";

import { shopifyFetch } from "@/lib/connectors/shopify-request-manager";
import { inspectCreativeQuality } from "./creative-quality-inspector";
import { chooseCorrectionRoute } from "./creative-correction-router";
import { inspectBackgroundQuality } from "./background-quality-inspector";
import { compileEnvironmentPrompt } from "./environment-prompt-compiler";
import { recordCreativeAttempt } from "./creative-history-v8";
import { groundProductOnScene } from "./surface-aware-composer";
import { analyzeProductVisually } from "./gemini-product-vision";
import { analyzeCreativeReferences } from "./creative-reference-engine";
import "server-only";

import sharp from "sharp";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";


import { generateCreativeBackground } from "./creative-background-provider";

type Product = {
  id: number;
  title: string;
  vendor?: string;
  description?: string;
  images: string[];
  productUrl: string;
};

// TRUE_AUTONOMOUS_POST_STYLE_V7
type Style = "AUTO" | "BOLD_DRAMATIC" | "SOFT_ELEGANT";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrap(text: string, limit: number) {

  const lines: string[] = [];
  let current = "";

  for (const word of text.trim().split(/\s+/)) {

    if (current && (current + " " + word).length > limit) {
      lines.push(current);
      current = word;
    } else {
      current = current ? current + " " + word : word;
    }
  }

  if (current) lines.push(current);

  return lines;
}

async function createDirection(
    product: Product,
    style: Style, transparentProduct?: Buffer) {

    const sourceUrl = product.images?.[0];

    if (!sourceUrl) {
        throw new Error("Original product reference is missing.");
    }

    const imageUrl = sourceUrl.startsWith("//")
        ? "https:" + sourceUrl
        : sourceUrl;

    const response = await traceCreativeStage("product.image.fetch", () => shopifyFetch(imageUrl, {
        cache: "no-store",
        signal: AbortSignal.timeout(30000)
    }));

    if (!response.ok) {
        throw new Error("Unable to fetch original product photograph.");
    }

    const reference = await sharp(
        Buffer.from(await response.arrayBuffer())
    )
    .rotate()
    .resize(1200, 1200, {
        fit: "inside",
        withoutEnlargement: true
    })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 95 })
    .toBuffer();

    console.log("[PRODUCT REFERENCE] Original image retrieved");

    const visualAnalysis = await traceCreativeStage("product.vision", () => analyzeProductVisually(
        product,
        reference
    ));

    // LOCAL_CREATIVE_REFERENCES_ONLY_V1: no remote discovery in this post pipeline.

    let referenceDirection = "";

    try {

        referenceDirection = await traceCreativeStage("reference.analysis", () => analyzeCreativeReferences(
            product.title,
            reference,
            style
        ));

        if (referenceDirection) {
            console.log(
                "[CREATIVE DIRECTOR] Approved visual references applied"
            );
        }

    } catch (error) {

        console.warn(
            "[VISUAL REFERENCES] Analysis unavailable:",
            error instanceof Error
                ? error.message
                : String(error)
        );

        console.log(
            "[CREATIVE DIRECTOR] Continuing with product-only analysis"
        );
    }

    const unifiedVisualContext = [
        "ACTUAL PRODUCT VISUAL ANALYSIS:",
        visualAnalysis.slice(0, 1800),
        "",
        "REFERENCE VISUAL INTELLIGENCE:",
        referenceDirection.slice(0, 2000)
    ].join("\n");

    // PRODUCT_AWARE_SCENE_CONTEXT_V6

    const designPlan = await traceCreativeStage("creative.plan", () => createCreativeDesignPlan(
        product,
        reference,
        unifiedVisualContext,
        style,
        transparentProduct
    ));

    // UNIFIED_CREATIVE_DIRECTION_V6
    // One authoritative AI-generated creative plan.
    // No secondary conflicting creative concept.

    const headline = (
        designPlan.typography.headline.trim() ||
        product.title
    )
        .replace(/[\r\n"*]/g, " ")
        .trim()
        .split(/\s+/)
        .slice(0, 5)
        .join(" ")
        .slice(0, 48)
        .toUpperCase();

    console.log(
        "[UNIFIED CREATIVE V6] Concept:",
        designPlan.concept
    );

    console.log(
        "[UNIFIED CREATIVE V6] Approach:",
        designPlan.creativeApproach
    );

    console.log(
        "[UNIFIED CREATIVE V6] Environment:",
        designPlan.backgroundPrompt
    );

    console.log(
        "[UNIFIED CREATIVE V6] Support:",
        designPlan.product.supportDescription
    );

    console.log(
        "[UNIFIED CREATIVE V6] Composition:",
        designPlan.composition
    );

    return {
        headline,
        concept: designPlan.concept.slice(0, 120),
        prompt: designPlan.backgroundPrompt,
        source: process.env.GOOGLE_TEXT_MODEL ||
            "gemini-3.5-flash-lite",
        reference,
        designPlan
    };
}
async function createBackdrop(
    direction: Awaited<ReturnType<typeof createDirection>>,
    style: Style,
    correctionFeedback: string = "",
    previousPrompt: string = ""
) {

  try {

    const design = direction.designPlan;

            // ENVIRONMENT_COMPILER_CONNECTION_V7

    let prompt: string;

    if (process.env.CREATIVE_IMAGE_PROVIDER === "cloudflare") {

        prompt = await traceCreativeStage("environment.prompt", () => compileEnvironmentPrompt(
            design,
            correctionFeedback,
            previousPrompt
        ));

        console.log(
            "[BACKGROUND ENGINE V7] Compiled environment length:",
            prompt.length
        );

    } else {

// DYNAMIC BACKGROUND ENGINE V5.1
    // DYNAMIC_PROMPT_BUDGET_V51
    // Preserve central rules and prioritize dynamic scene details.

    const compact = (value: string, limit: number) => {
        const normalized = value.replace(/\s+/g, " ").trim();

        if (normalized.length <= limit) {
            return normalized;
        }

        const boundary = normalized.lastIndexOf(" ", limit);

        return normalized
            .slice(0, boundary > 0 ? boundary : limit)
            .trim();
    };

    const maxPromptLength =
        process.env.CREATIVE_IMAGE_PROVIDER === "cloudflare"
            ? 1800
            : 3800;

    const rules = getBackgroundPhotographyRules()
        .replace(/\s+/g, " ")
        .trim();

    const rotation =
        design.product.supportMode === "FLAT_LAY"
            ? design.product.rotationDegrees
            : 0;

    const required = [

        ...(process.env.CREATIVE_IMAGE_PROVIDER === "studio"
            ? [
                design.product.supportMode === "FLAT_LAY"
                    ? "[LOCAL_STUDIO_MODE:FLAT_LAY]"
                    : "[LOCAL_STUDIO_MODE:UPRIGHT]"
              ]
            : []),

        rules,

        "Empty environment only. No products, text or logos.",

        "Support: " +
            design.product.supportMode + ". " +
            compact(design.product.supportDescription, 100),

        "Palette: " +
            design.palette.join(", "),

        "Clear staging center: " +
            design.product.centerX + ", " +
            design.product.centerY +
            "; prominence " +
            design.product.prominence +
            "; rotation " +
            rotation + " degrees.",

        design.typography.enabled
            ? "Reserve clear space for later typography."
            : "",

        correctionFeedback
            ? "Correct: " + compact(correctionFeedback, 150)
            : ""

    ].filter(Boolean).join(" ");

    const available =
        maxPromptLength - required.length - 8;

    if (available < 200) {
        throw new Error(
            "Insufficient prompt budget for autonomous scene direction."
        );
    }

    const scene = compact(
        design.backgroundPrompt,
        available
    );

    prompt =
        "Scene: " + scene + " " + required;

    if (prompt.length > maxPromptLength) {
        throw new Error(
            "Dynamic prompt exceeds allocated provider budget."
        );
    }

    console.log(
        "[BACKGROUND ENGINE V5.1] Dynamic concept:",
        design.concept
    );

    console.log(
        "[BACKGROUND ENGINE V5.1] Dynamic palette:",
        design.palette
    );

    console.log(
        "[BACKGROUND ENGINE V5.1] Scene budget:",
        available
    );

    console.log(
        "[BACKGROUND ENGINE V5.1] Original scene length:",
        design.backgroundPrompt.length
    );

    console.log(
        "[BACKGROUND ENGINE V5.1] Final prompt length:",
        prompt.length
    );

    console.log(
        "[BACKGROUND ENGINE V5.1] Final prompt:",
        prompt
    );

    
    }

    if (previousPrompt && prompt === previousPrompt) {
        throw new Error("Background correction repeated the failed prompt");
    }

    const generated = await traceCreativeStage("background.generate", () => generateCreativeBackground(
            prompt,
            1080,
            1080
        ));

    console.log(
      "[POST BACKGROUND] Provider:", generated.provider
    );

    return {

      buffer: await sharp(
        Buffer.from(generated.base64, "base64")
      )
      .resize(1080, 1080, { fit: "cover" })
      .png()
      .toBuffer(),

      provider: generated.provider,
      prompt
    };

  } catch (error) {
    console.error("[POST BACKGROUND] Generation failed:", error);
    throw new Error(
        error instanceof Error ? `AI background generation failed: ${error.message}` : "AI background generation failed"
    );
  }
}

export async function generateGeminiDirectedPost(
  product: Product,
  cutout: Buffer,
  style: Style
) {
  return runCreativeTrace(product.id, async () => {


  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false"
  ) {
    throw new Error("Publishing safety check failed");
  }

  const direction = await traceCreativeStage("direction.total", () => createDirection(
        product,
        style,
        cutout
    ));

  const design = direction.designPlan;
  // AUTONOMOUS_TYPOGRAPHY_DECISION_V6
  // Respect the AI-generated typography decision.
  console.log(
      "[UNIFIED CREATIVE V6] Typography enabled:",
      design.typography.enabled
  );

  const rotationDegrees =
      design.product.supportMode === "FLAT_LAY"
          ? design.product.rotationDegrees
          : 0;

  const orientedCutout =
      Math.abs(rotationDegrees) >= 1
          ? await sharp(cutout)
              .ensureAlpha()
              .rotate(rotationDegrees, {
                  background: {
                      r: 0,
                      g: 0,
                      b: 0,
                      alpha: 0
                  }
              })
              .png()
              .toBuffer()
          : cutout;

  console.log(
      "[DYNAMIC ORIENTATION] Applied rotation:",
      rotationDegrees
  );

  direction.prompt = [
      direction.prompt,
      "",
      "FINAL CREATIVE DESIGN REQUIREMENTS:",
      design.backgroundPrompt,
      "Physical support: " +
          design.product.supportDescription,
      "Product image-plane rotation: " +
          rotationDegrees + " degrees.",
      "Desired product center: " +
          design.product.centerX + ", " +
          design.product.centerY,
      "Desired product prominence: " +
          design.product.prominence,
      "Typography direction: " +
          design.typographyDirection,
      "Leave suitable negative space when typography is enabled.",
      "Generate only the environment and compatible support.",
      "Never render products, advertising text or logos."
  ].join("\n");

  type ProductBounds = {
      x: number;
      y: number;
      width: number;
      height: number;
  };

  // ADAPTIVE_PRODUCT_PROMINENCE_V1
  const placementRegistry =
      new WeakMap<Buffer, ProductBounds>();

  // CONTACT_SHADOW_REPAIR_V12A: local to this creative run.
  const compositionMemory: NonNullable<Parameters<typeof groundProductOnScene>[7]> = {};
  async function composePlannedScene(
      background: Buffer,
      feedback: string = "",
      shadowOnly: boolean = false
  ): Promise<Buffer> {

      let bounds: ProductBounds | undefined;

      const advice = [
          feedback,
          "CREATIVE DESIGN GUIDANCE:",

          // UNIFIED_COMPOSITION_CONTEXT_V6

          "Creative concept: " +
              design.concept.slice(0, 180),

          "Creative approach: " +
              design.creativeApproach.slice(0, 150),

          "Planned composition: " +
              design.composition.slice(0, 220),

          "Planned physical support: " +
              design.product.supportDescription.slice(0, 200),
          "Desired product center: " +
              design.product.centerX + ", " +
              design.product.centerY,
          "Desired product prominence: " +
              design.product.prominence,
          "Planned support mode: " +
              design.product.supportMode,
          "Preserve valid physical support and perspective.",
          "Respect planned layout and keep product clear of copy region: " + JSON.stringify(design.layout?.copyRegion || null),
          "Respect planned product prominence while adapting to actual physical support and preserving the intended composition.",
          "Avoid oversized props that compete with the product.",
          "Preserve all original product boundaries.",
          "Use negative space intentionally rather than leaving unnecessary empty canvas.",
          design.typography.enabled
              ? "Reserve a usable text region outside the actual product silhouette."
              : "Prioritize balanced product-focused composition.",
          "The supplied cutout already has its intended orientation.",
          design.typography.enabled
              ? "Preserve suitable negative space for typography."
              : "Prioritize photographic composition."
      ].filter(Boolean).join("\n").slice(0, 1500);

      const backgroundGraphics = await traceCreativeStage("graphics.background", () => renderAdvertisingBackgroundGraphics(design, 1080, 1080, product.title, product.description || ""));
      const composed = await traceCreativeStage("composition.total", () => groundProductOnScene(
          orientedCutout,
          background,
          { width: 1080, height: 1080 },
          advice,
          (area, actualMode) => {

              if (
                  Math.abs(rotationDegrees) >= 1 &&
                  actualMode !== "FLAT_LAY"
              ) {
                  throw new Error(
                      "Background rejected: rotated product requires a compatible flat-lay scene."
                  );
              }

                  // DYNAMIC_SUPPORT_COMPATIBILITY_V7B

    const plannedMode = design.product.supportMode;

    const compatibleStandingSupport =
        (plannedMode === "UPRIGHT" &&
            actualMode === "SUPPORTED") ||
        (plannedMode === "SUPPORTED" &&
            actualMode === "UPRIGHT");

    if (compatibleStandingSupport) {
        console.log(
            "[SUPPORT COMPATIBILITY V7B] Compatible standing arrangement",
            { plannedMode, actualMode }
        );
    }

    if (
        design.layout &&
        actualMode !== plannedMode &&
        !compatibleStandingSupport
    ) {
                  throw new Error("Background rejected: actual support mode conflicts with structured design");
              }
              bounds = area;
          },
          {
              prominence: design.product.prominence,
              centerX: design.product.centerX,
              centerY: design.product.centerY,
              supportMode: design.product.supportMode,
              copyRegion: design.typography.enabled ? design.layout?.copyRegion : undefined
          }, backgroundGraphics, compositionMemory, shadowOnly
      ));

      if (!bounds) {
          throw new Error(
              "Exact product boundaries unavailable"
          );
      }

      placementRegistry.set(composed, bounds);

      // CURRENT_RUN_COMPOSITION_DEBUG_V6

      if (process.env.CREATIVE_DEBUG_ENABLED === "true") {

          const debugCompositePath =
              debugBasePath +
              "-composite-" + Date.now() + ".png";

          await writeFile(
              debugCompositePath,
              await sharp(composed).png().toBuffer()
          );

          console.log(
              "[CREATIVE DEBUG V6] Composite:",
              debugCompositePath
          );
      }

      console.log(
          "[DYNAMIC COMPOSITION] Product boundaries:",
          JSON.stringify(bounds)
      );

      const measured = Math.max(bounds.width / 1080, bounds.height / 1080);
      const requested = design.product.prominence;
      const minimum = requested * 0.8;
      const prominenceReport = { requested, measured, minimum, bounds, accepted: measured >= minimum };
      console.log("[ADAPTIVE PRODUCT PROMINENCE V1]", JSON.stringify(prominenceReport));
      if (process.env.CREATIVE_DEBUG_ENABLED === "true") {
          await writeFile(debugBasePath + "-prominence-" + randomUUID() + ".json", JSON.stringify(prominenceReport, null, 2));
      }
      if (!prominenceReport.accepted) {
          throw new Error(`Background rejected: insufficient safe product staging for planned prominence ${requested.toFixed(3)}; measured ${measured.toFixed(3)}. Provide a compatible larger unobstructed staging region and maintain copy space.`);
      }
      return composed;
  }

  // DEBUG_INITIALIZATION_FIX_V6

  const id = randomUUID();

  const directory = path.join(
      process.cwd(),
      ".local-media",
      "images"
  );

  await mkdir(directory, { recursive: true });

  const output = path.join(directory, id + ".jpg");

  const debugDirectory = path.join(
      process.cwd(),
      ".local-media",
      "debug",
      id
  );

  const debugBasePath = path.join(debugDirectory, id);

  if (process.env.CREATIVE_DEBUG_ENABLED === "true") {

      await mkdir(
          debugDirectory,
          { recursive: true }
      );

      console.log(
          "[CREATIVE DEBUG V6] Run ID:",
          id
      );

      console.log(
          "[CREATIVE DEBUG V6] Debug directory:",
          debugDirectory
      );
  }

  await recordCreativeAttempt(product.id, design);
  if (process.env.CREATIVE_DEBUG_ENABLED === "true") {
      await writeFile(debugBasePath + "-design.json", JSON.stringify({
          productId: product.id, productTitle: product.title,
          originalImageUrl: product.images[0], design
      }, null, 2));
      await writeFile(debugBasePath + "-cutout.png", await sharp(cutout).png().toBuffer());
  }

  // PRE_COMPOSITION_BACKGROUND_VALIDATION_V6

  let backgroundRegenerationCount = 0;
const MAX_BACKGROUND_REGENERATIONS = 2;
let lastBackgroundPrompt = "";

  async function validateBackdrop(
      candidate: Awaited<ReturnType<typeof createBackdrop>>
  ) {

      // CURRENT_RUN_BACKGROUND_DEBUG_V6

      const debugSuffix = backgroundRegenerationCount > 0
          ? "replacement-" + backgroundRegenerationCount
          : "initial";

      const debugBackgroundPath =
          debugBasePath +
          "-background-" + debugSuffix + ".png";

      if (process.env.CREATIVE_DEBUG_ENABLED === "true") {

          await writeFile(
              debugBackgroundPath,
              await sharp(candidate.buffer).png().toBuffer()
          );

          console.log(
              "[CREATIVE DEBUG V6] Background:",
              debugBackgroundPath
          );
      }

      const report = await traceCreativeStage("background.inspect", () => inspectBackgroundQuality(
          candidate.buffer,
          direction.reference,
          direction.designPlan
      ));

      if (process.env.CREATIVE_DEBUG_ENABLED === "true") {
          await writeFile(debugBasePath + "-background-" + debugSuffix + "-prompt.txt", candidate.prompt);
          await writeFile(debugBasePath + "-background-" + debugSuffix + "-quality.json", JSON.stringify(report, null, 2));
      }
      return report;
  }

  async function regenerateBackground(feedback: string) {

    let currentFeedback = feedback;
    const failures: string[] = [];

    while (backgroundRegenerationCount < MAX_BACKGROUND_REGENERATIONS) {

        backgroundRegenerationCount++;

        const attempt = backgroundRegenerationCount;

        console.log(
            `[BACKGROUND REGENERATION V8] Attempt ${attempt}/${MAX_BACKGROUND_REGENERATIONS}`
        );

        let replacement;

        try {
            replacement = await createBackdrop(
                direction,
                style,
                currentFeedback,
                lastBackgroundPrompt || backdrop.prompt
            );
        } catch (error) {
            const reason = error instanceof Error
                ? error.message
                : "Unknown generation error";

            failures.push(`Attempt ${attempt}: ${reason}`);

            console.error(
                "[BACKGROUND REGENERATION V8] Generation failed:",
                reason
            );

            throw new Error(
                "Background generation failed during recovery: " +
                failures.join(" | ")
            );
        }

        lastBackgroundPrompt = replacement.prompt;

        const report = await validateBackdrop(replacement);

        if (report.accepted) {

            console.log(
                `[BACKGROUND REGENERATION V8] Attempt ${attempt} accepted`
            );

            return replacement;
        }

        const rejection = [
            report.correction,
            ...report.issues
        ].filter(Boolean).join(". ");

        failures.push(
            `Attempt ${attempt}: ${report.issues.join("; ")}`
        );

        console.warn(
            `[BACKGROUND REGENERATION V8] Attempt ${attempt} rejected:`,
            report.issues
        );

        // CUMULATIVE_BACKGROUND_RECOVERY_V9

        currentFeedback = [
            "Repeated background validation failure. Replace the incompatible physical arrangement with a materially different compatible scene. Do not merely repeat the previous location with additional removal instructions. Preserve the product-specific commercial objective and required support geometry.",
            "LATEST REJECTION EVIDENCE:",
            rejection,
            "EARLIER REJECTION EVIDENCE:",
            currentFeedback
        ].filter(Boolean).join("\n").slice(0, 3000);

        console.log(
            "[BACKGROUND RECOVERY V9] Structural redesign required"
        );
    }

    throw new Error(
        "Background regeneration exhausted " +
        MAX_BACKGROUND_REGENERATIONS +
        " attempts. All replacement backgrounds failed validation. " +
        failures.join(" | ")
    );
}
  let backdrop = await createBackdrop(
      direction,
      style
  );

  const initialBackgroundQuality =
      await validateBackdrop(backdrop);

  if (!initialBackgroundQuality.accepted) {

      console.warn(
          "[BACKGROUND VALIDATION V6] Initial scene rejected:",
          initialBackgroundQuality.issues
      );

      const feedback = [
          initialBackgroundQuality.correction,
          ...initialBackgroundQuality.issues
      ].filter(Boolean).join(". ");

      backdrop = await traceCreativeStage("background.replacement", () => regenerateBackground(feedback));

  } else {

      console.log(
          "[BACKGROUND VALIDATION V6] Initial scene accepted"
      );
  }

  console.log(
      "[BACKGROUND VALIDATION V6] Approved for product composition"
  );

  const foreground = await sharp(cutout)
    .trim()
    .resize({
      width: 780,
      height: 730,
      fit: "inside"
    })
    .png()
    .toBuffer();

  const size = await sharp(foreground).metadata();

  if (!size.width || !size.height) {
    throw new Error("Invalid product cutout");
  }

  const left = Math.round((1080 - size.width) / 2);
  const top = 820 - size.height;

  const shadow = await sharp(Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg"
      width="1080" height="1080">

      <ellipse cx="540" cy="827"
        rx="${Math.max(70, size.width * 0.42)}"
        ry="26"
        fill="#000000"
        opacity=".32"/>

    </svg>
  `))
  .blur(15)
  .png()
  .toBuffer();

  const bold = style === "BOLD_DRAMATIC";

  const headlineLines = wrap(
    direction.headline, 23
  ).slice(0, 3);

  const headline = headlineLines.map(
    (line, index) => `
      <text x="540" y="${175 + index * 65}"
        text-anchor="middle"
        font-size="${bold ? 55 : 52}"
        font-weight="${bold ? 700 : 400}">
        ${escapeXml(line)}
      </text>
    `
  ).join("");

  const title = wrap(product.title, 48)
    .slice(0, 3)
    .map((line, index) => `
      <text x="540" y="${855 + index * 38}"
        text-anchor="middle"
        font-size="29">
        ${escapeXml(line)}
      </text>
    `).join("");

  const typography = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg"
      width="1080" height="1080">

      <defs>

        <linearGradient id="top" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000"
            stop-opacity=".78"/>
          <stop offset="100%" stop-color="#000000"
            stop-opacity="0"/>
        </linearGradient>

        <linearGradient id="bottom" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000"
            stop-opacity="0"/>
          <stop offset="100%" stop-color="#000000"
            stop-opacity=".85"/>
        </linearGradient>

      </defs>

      <rect width="1080" height="350" fill="url(#top)"/>

      <rect y="780" width="1080" height="300"
        fill="url(#bottom)"/>

      <g fill="#FFFFFF" font-family="Arial, sans-serif">

        <text x="540" y="88"
          text-anchor="middle"
          letter-spacing="7"
          font-size="26">
          DAILUS RETAIL
        </text>

        <g font-family="${bold ? "Arial" : "Georgia"}, serif">
          ${headline}
        </g>

        ${title}

        <text x="540" y="1020"
          text-anchor="middle"
          letter-spacing="3"
          font-size="25"
          font-weight="700">
          SHOP AT DAILUSRETAIL.COM
        </text>

      </g>

    </svg>
  `);

  

  let grounded: Buffer;

  // INTELLIGENT_CORRECTION_V6A
  // Recover incompatible scenes within the existing budget.

  while (true) {

      try {

          grounded = await composePlannedScene(backdrop.buffer);

          break;

      } catch (error) {

          const reason = error instanceof Error
              ? error.message
              : "";

          const sceneRejected =
              /Background rejected:|Scene has insufficient product space|Product placement exceeds scene boundaries/i
                  .test(reason);

          if (!sceneRejected) {
              throw error;
          }

          if (
              backgroundRegenerationCount >=
              MAX_BACKGROUND_REGENERATIONS
          ) {
              console.warn(
                  "[CORRECTION V6A] Background budget exhausted",
                  reason
              );

              throw error;
          }

          console.warn(
              "[CORRECTION V6A] Incompatible composition",
              {
                  reason,
                  remaining:
                      MAX_BACKGROUND_REGENERATIONS -
                      backgroundRegenerationCount
              }
          );

          backdrop = await traceCreativeStage(
              "background.replacement",
              () => regenerateBackground(reason)
          );
      }
  }


  void shadow;
  void left;
  void top;

  // INTELLIGENT_CORRECTION_V1: retain actual rendered layout positions.
  let lastTypographyRegion: ProductBounds | undefined;
  let lastWatermarkPosition: { x: number; y: number } | undefined;
  // TEXT_ONLY_WATERMARK_V1
  async function buildWebsiteWatermark(
      scene: Buffer,
      bounds: ProductBounds,
      typography: Buffer | null | undefined,
      avoidPosition?: { x: number; y: number }
  ): Promise<Buffer | null> {
      // Optional clean export mode; default is a protected preview.
      if (process.env.CREATIVE_WATERMARK_ENABLED === "false") {
          return null;
      }

      const { data: pixels, info } = await sharp(scene)
          .toColourspace("srgb")
          .removeAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });
      const { width: w, height: h, channels } = info;
      if (channels !== 3 || w !== 1080 || h !== 1080) {
          throw new Error("Unsupported watermark canvas");
      }
      const textMask = typography ? await sharp(typography)
          .toColourspace("srgb")
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true }) : null;
      if (textMask && (textMask.info.width !== w ||
          textMask.info.height !== h || textMask.info.channels !== 4)) {
          throw new Error("Invalid watermark typography mask");
      }

      const margin = 24;
      const rw = 210;
      const rh = 34;
      const mx = Math.round((w - rw) / 2);
      const my = Math.round((h - rh) / 2);
      const right = w - margin - rw;
      const bottom = h - margin - rh;
      const candidates = [
          [right, bottom], [margin, bottom], [mx, bottom],
          [right, margin], [margin, margin], [mx, margin],
          [right, my], [margin, my]
      ];
      let best: { x: number; y: number; fill: string; score: number } | null = null;
      for (const [x, y] of candidates) {
          if (avoidPosition && x === avoidPosition.x && y === avoidPosition.y) continue;
          const padding = 12;
          if (x < bounds.x + bounds.width + padding &&
              x + rw > bounds.x - padding &&
              y < bounds.y + bounds.height + padding &&
              y + rh > bounds.y - padding) continue;

          let occupied = false;
          if (textMask) {
              for (let py = Math.max(0, y - 6); py < Math.min(h, y + rh + 6) && !occupied; py++) {
                  for (let px = Math.max(0, x - 6); px < Math.min(w, x + rw + 6); px++) {
                      if (textMask.data[(py * w + px) * 4 + 3] > 0) {
                          occupied = true;
                          break;
                      }
                  }
              }
          }
          if (occupied) continue;

          let sum = 0, squares = 0, count = 0;
          for (let py = y; py < y + rh; py += 2) {
              for (let px = x; px < x + rw; px += 2) {
                  const i = (py * w + px) * 3;
                  const l = 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
                  sum += l;
                  squares += l * l;
                  count++;
              }
          }
          const mean = sum / count;
          const variation = Math.sqrt(Math.max(0, squares / count - mean * mean));
          const fill = mean >= 127.5 ? "#000000" : "#ffffff";
          // Favor quiet regions with visible contrast at low opacity.
          const score = 0.15 * Math.max(mean, 255 - mean) - 0.30 * variation;
          if (!best || score > best.score) best = { x, y, fill, score };
      }
      if (!best) {
          throw new Error("No safe watermark position outside product and advertising text");
      }
      lastWatermarkPosition = { x: best.x, y: best.y };
      console.log("[TEXT WATERMARK V1] Position:", best.x, best.y, "Color:", best.fill);
      return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
          <text x="${best.x + rw / 2}" y="${best.y + 23}" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="500" fill="${best.fill}" opacity="0.15">dailusretail.com</text>
      </svg>`);
  }

  void typography;

  async function renderPlannedCreative(
      scene: Buffer,
      repair: "TYPOGRAPHY" | "WATERMARK" | "NONE" = "NONE"
  ): Promise<Buffer> {

      const bounds = placementRegistry.get(scene);

      if (!bounds) {
          throw new Error(
              "Product protection boundaries missing"
          );
      }

      const dynamicTypography =
          await traceCreativeStage("typography.render", () => renderDynamicTypography(
              scene,
              direction.designPlan,
              bounds,
              product.title,
              product.description || "",
              {
                  avoidRegion: repair === "TYPOGRAPHY" ? lastTypographyRegion : undefined,
                  onLayout: region => { lastTypographyRegion = region; }
              }
          ));

          // DESIGN EXECUTION QUALITY GATE V1

      if (
          direction.designPlan.typography.enabled &&
          !dynamicTypography
      ) {

          console.error(
              "[DESIGN EXECUTION] Required typography missing"
          );

          throw new Error(
              "Commercial design incomplete: no safe typography layout available."
          );
      }

      console.log(
          "[DESIGN EXECUTION] Typography:",
          dynamicTypography
              ? "PASS"
              : "NOT_REQUIRED"
      );

      const layers: { input: Buffer }[] = [];

      if (dynamicTypography) {

          layers.push({
              input: dynamicTypography
          });

          console.log(
              "[CREATIVE STUDIO] Dynamic typography applied"
          );

      } else {

          console.log(
              "[CREATIVE STUDIO] Typography omitted for this composition"
          );
      }

      const websiteWatermark = await traceCreativeStage("watermark.render", () => buildWebsiteWatermark(scene, bounds, dynamicTypography,
          repair === "WATERMARK" ? lastWatermarkPosition : undefined));
      if (websiteWatermark) {
          layers.push({ input: websiteWatermark });
      }

      const output = sharp(scene);
      if (layers.length) {
          output.composite(layers);
      }

      return output.jpeg({ quality: 96 }).toBuffer();
  }

  let finalImage = await traceCreativeStage("render.total", () => renderPlannedCreative(grounded));

  let quality = await traceCreativeStage("creative.inspect", () => inspectCreativeQuality(
      product.title,
      direction.reference,
      finalImage,
      { plan: direction.designPlan, description: product.description || "" }
  ));

  if (!quality.packagingPreserved || !quality.correctProduct) {
      throw new Error(
          "Original product identity inspection failed"
      );
  }

  // INTELLIGENT_CORRECTION_V1: one targeted post-inspection repair.
  const route = chooseCorrectionRoute(quality, backgroundRegenerationCount >= MAX_BACKGROUND_REGENERATIONS);
  console.log("[CORRECTION ROUTER V1] Route:", route);
  const debugEnabled = process.env.CREATIVE_DEBUG_ENABLED === "true";
  if (debugEnabled) {
      await writeFile(debugBasePath + "-final-initial.jpg", finalImage);
      await writeFile(debugBasePath + "-final-initial-quality.json", JSON.stringify(quality, null, 2));
      await writeFile(debugBasePath + "-correction-route.json", JSON.stringify({ route, target: quality.correctionTarget, backgroundRegenerationUsed: backgroundRegenerationCount > 0, backgroundRegenerationCount }, null, 2));
  }

  if (route !== "NONE" && route !== "HOLD") {
      try {
          const feedback = [quality.correction, ...quality.issues]
              .filter(Boolean).join("\n").slice(0, 1500);
          let candidateBackdrop = backdrop;
          let candidateScene = grounded;
          if (route === "BACKGROUND") {
              candidateBackdrop = await traceCreativeStage("background.replacement", () => regenerateBackground(feedback));
              candidateScene = await composePlannedScene(candidateBackdrop.buffer, feedback);
          } else if (route === "PRODUCT_INTEGRATION") {
              const shadowOnly = direction.designPlan.product.supportMode !== "FLAT_LAY" &&
                  quality.correctionTarget === "PRODUCT_INTEGRATION" &&
                  quality.packagingPreserved && quality.correctProduct &&
                  quality.perspectiveCompatible && quality.lightingCompatible &&
                  !quality.contactShadowValid && quality.issues.length > 0 &&
                  quality.issues.every(issue => /\b(shadows?|float(?:s|ing)?|detached|ground(?:ed|ing)?)\b/i.test(issue) &&
                      !/\b(scale|size|rotation|perspective|clipp\w*|cropp\w*|overhang\w*|occlu\w*|obstruct\w*|distort\w*|incompatible|wrong|lighting|color|colour)\b/i.test(issue));
              console.log("[CONTACT SHADOW V12A] Shadow-only correction:", shadowOnly);
              candidateScene = await composePlannedScene(backdrop.buffer, feedback, shadowOnly);
          }
          // Typography and watermark routes reuse the original composited pixels.
          const candidateImage = await traceCreativeStage("render.total", () => renderPlannedCreative(candidateScene,
              route === "TYPOGRAPHY" || route === "WATERMARK" ? route : "NONE"));
          if (candidateImage.equals(finalImage)) {
              throw new Error("Targeted repair produced no visual change");
          }
          if (debugEnabled) await writeFile(debugBasePath + "-final-repair.jpg", candidateImage);
          const candidateQuality = await traceCreativeStage("creative.inspect", () => inspectCreativeQuality(
              product.title, direction.reference, candidateImage,
              { plan: direction.designPlan, description: product.description || "" }
          ));
          if (debugEnabled) await writeFile(debugBasePath + "-final-repair-quality.json", JSON.stringify(candidateQuality, null, 2));
          if (candidateQuality.decision === "PASS" && candidateQuality.packagingPreserved && candidateQuality.correctProduct) {
              finalImage = candidateImage;
              quality = candidateQuality;
              backdrop = candidateBackdrop;
              console.log("[CORRECTION ROUTER V1] Repair accepted:", route);
          } else {
              console.warn("[CORRECTION ROUTER V1] Repair did not pass; holding creative");
          }
      } catch (error) {
          console.warn("[CORRECTION ROUTER V1] Targeted repair unavailable:", error instanceof Error ? error.message.slice(0, 300) : "Unknown error");
      }
  }

  // CURRENT_RUN_QUALITY_DEBUG_V6

  if (process.env.CREATIVE_DEBUG_ENABLED === "true") {

      const debugBase =
          debugBasePath;

      await writeFile(
          debugBase + "-quality.json",
          JSON.stringify(quality, null, 2)
      );

      if (quality.decision !== "PASS") {

          await writeFile(
              debugBase + "-rejected.jpg",
              await sharp(finalImage).jpeg({ quality: 95 }).toBuffer()
          );
      }

      console.log(
          "[CREATIVE DEBUG V6] Quality report:",
          debugBase + "-quality.json"
      );
  }

  if (quality.decision !== "PASS") {

      console.warn(
          "[QUALITY] Creative withheld from Approval Queue"
      );

      throw new Error(
          "Visual quality inspection did not pass: " +
          quality.score + "/100"
      );
  }

  await writeFile(output, finalImage);

  console.log(
      "[QUALITY] Final accepted score:",
      quality.score + "/100"
  );

  console.log(
      "[QUALITY] Creative accepted for owner review"
  );

  const finalMetadata = await sharp(output).metadata();

  if (
      finalMetadata.width !== 1080 ||
      finalMetadata.height !== 1080
  ) {
      throw new Error("Final Instagram Post dimensions are incorrect.");
  }

  console.log("[GEMINI POST] Dimensions: 1080 x 1080");

  console.log("[GEMINI POST] Completed:", id);
  console.log("[GEMINI POST] Creative source:", direction.source);
  console.log("[GEMINI POST] Background:", backdrop.provider);

  return {

    id,
    style,
    filePath: output,
    imageUrl: "/api/media/images/" + id,
    width: 1080,
    height: 1080,
    concept: direction.concept,
    creativeSource: direction.source,
    backgroundProvider: backdrop.provider,
    quality
  };

  });
}
