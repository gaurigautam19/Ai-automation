
import { NextRequest, NextResponse } from "next/server";
import { verifyOwnerSession } from "@/lib/owner-session";
import { generateImageWithFallback } from "@/lib/media/image-router";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let generating = false;

export async function POST(request: NextRequest) {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  // Protect this cookie-authenticated endpoint from
  // cross-origin generation requests.
  const origin = request.headers.get("origin");
  const expectedOrigin = new URL(request.url).origin;

  if (!origin || origin !== expectedOrigin) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const contentType = request.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Expected JSON" },
      { status: 415 }
    );
  }

  const contentLength = Number(
    request.headers.get("content-length") || 0
  );

  if (contentLength > 8192) {
    return NextResponse.json(
      { error: "Request too large" },
      { status: 413 }
    );
  }

  if (generating) {
    return NextResponse.json(
      { error: "An image is already generating" },
      { status: 429 }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON" },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  const prompt = (body as Record<string, unknown>).prompt;

  if (
    typeof prompt !== "string" ||
    !prompt.trim() ||
    prompt.length > 4000
  ) {
    return NextResponse.json(
      { error: "Prompt must contain 1-4000 characters" },
      { status: 400 }
    );
  }

  generating = true;

  try {
    const result = await generateImageWithFallback(prompt);

    const extension =
      result.mimeType === "image/jpeg" ? "jpg" :
      result.mimeType === "image/png" ? "png" :
      result.mimeType === "image/webp" ? "webp" :
      null;

    if (!extension) {
      throw new Error("Unsupported image format");
    }

    const imageBytes = Buffer.from(result.base64, "base64");

    if (
      imageBytes.length === 0 ||
      imageBytes.length > 20 * 1024 * 1024
    ) {
      throw new Error("Invalid generated image size");
    }

    const id = randomUUID();
    const directory = path.join(
      process.cwd(),
      ".local-media",
      "images"
    );

    await mkdir(directory, { recursive: true });

    await writeFile(
      path.join(directory, `${id}.${extension}`),
      imageBytes,
      { flag: "wx" }
    );

    return NextResponse.json(
      {
        success: true,
        id,
        provider: result.provider,
        model: result.model,
        mimeType: result.mimeType,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "[IMAGE GENERATION]",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Image generation failed" },
      { status: 502 }
    );
  } finally {
    generating = false;
  }
}
