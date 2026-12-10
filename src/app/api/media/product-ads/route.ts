import { NextRequest, NextResponse } from "next/server";
import { verifyOwnerSession } from "@/lib/owner-session";
import sharp from "sharp";
import { analyzeProductVisually } from "@/lib/media/gemini-product-vision";
import { generateGeminiDraft } from "@/lib/gemini-text";
import { generateCreativeBackground } from "@/lib/media/creative-background-provider";

import { composeProductAdvertisement } from "@/lib/media/product-ad-composer";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let generating = false;

export async function POST(request: NextRequest) {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return NextResponse.json(
      { error: "Invalid origin" },
      { status: 403 }
    );
  }

  if (process.env.PUBLISHING_ENABLED !== "false") {
    return NextResponse.json(
      { error: "Publishing must remain disabled" },
      { status: 403 }
    );
  }

  if (!(request.headers.get("content-type") || "")
    .includes("application/json")) {
    return NextResponse.json(
      { error: "Expected JSON" },
      { status: 415 }
    );
  }

  const length = Number(request.headers.get("content-length") || 0);
  if (length > 8192) {
    return NextResponse.json(
      { error: "Request too large" },
      { status: 413 }
    );
  }

  if (generating) {
    return NextResponse.json(
      { error: "Advertisement already generating" },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;

  try {
    const parsed: unknown = await request.json();

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid request");
    }

    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const referenceId = body.referenceId;
  const creativeDirection = body.creativeDirection;

  if (
    typeof referenceId !== "string" ||
    !UUID_PATTERN.test(referenceId)
  ) {
    return NextResponse.json(
      { error: "Valid product reference ID required" },
      { status: 400 }
    );
  }

  if (
    typeof creativeDirection !== "string" ||
    creativeDirection.trim().length < 3 ||
    creativeDirection.length > 1000
  ) {
    return NextResponse.json(
      { error: "Creative direction must contain 3-1000 characters" },
      { status: 400 }
    );
  }

  generating = true;

  try {
    const referencePath = path.join(
      process.cwd(),
      ".local-media",
      "product-references",
      `${referenceId}.png`
    );

    const productImage = await readFile(referencePath);

    if (
      productImage.length === 0 ||
      productImage.length > 20 * 1024 * 1024
    ) {
      throw new Error("Invalid product image");
    }

    const reference = await sharp(productImage)
      .rotate()
      .resize(1200, 1200, {
        fit: "inside",
        withoutEnlargement: true
      })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 95 })
      .toBuffer();

    const analysis = await analyzeProductVisually(
      {
        title: "Identify the exact product in the reference photograph",
        description: creativeDirection
      },
      reference
    );

    const direction = await generateGeminiDraft({
      event: "Original commercial product photography",
      department: "Creative Director",
      channel: "Instagram",
      voice: "Professional and authentic",
      positioning: "Premium photographic advertising",
      detail: [
        "Actual product visual analysis: " + analysis,
        "Owner preference: " + creativeDirection,
        "Creative variation: " + randomUUID(),
        "Invent an original photographic environment.",
        "Choose all colors, patterns and textures dynamically.",
        "Match the reference product's perspective and lighting.",
        "Create an appropriate physical supporting surface.",
        "No products, bottles, packaging, logos or text in the background.",
        "No CGI appearance or artificial glow.",
        "Use realistic DSLR photographic aesthetics.",
        "Preserve the original product packaging.",
        "Return the concept as title.",
        "Return a concise headline as hook.",
        "Return only the background photography prompt as content."
      ].join("\n")
    });

    if (!direction.content?.trim()) {
      throw new Error("No dynamic photography direction returned.");
    }

    const prompt = [
      direction.content,
      "Empty photographic environment only.",
      "No products or additional packaging.",
      "Natural perspective and realistic supporting surface.",
      "Vertical 4:5 professional commercial photography."
    ].join(" ");

    console.log("[AI STUDIO] Concept:", direction.title);
    console.log("[AI STUDIO] Dynamic prompt:", prompt);

    const rendered = await generateCreativeBackground(prompt);

    const generated = {
      ...rendered,
      provider: "nvidia"
    };

    const backgroundImage = Buffer.from(
      generated.base64,
      "base64"
    );

    const completedImage = await composeProductAdvertisement(
      productImage,
      backgroundImage
    );

    const id = randomUUID();

    const outputDirectory = path.join(
      process.cwd(),
      ".local-media",
      "images"
    );

    await mkdir(outputDirectory, { recursive: true });

    await writeFile(
      path.join(outputDirectory, `${id}.jpg`),
      completedImage,
      { flag: "wx" }
    );

    return NextResponse.json({
      success: true,
      id,
      imageUrl: `/api/media/images/${id}`,
      provider: generated.provider,
      model: generated.model,
      mimeType: "image/jpeg",
      requiresOwnerApproval: true,
      automaticPublishing: false,
    });
  } catch (error) {
    console.error(
      "[PRODUCT AD GENERATION]",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Product advertisement generation failed" },
      { status: 502 }
    );
  } finally {
    generating = false;
  }
}

