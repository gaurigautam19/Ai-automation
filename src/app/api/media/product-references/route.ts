import { NextRequest, NextResponse } from "next/server";
import { verifyOwnerSession } from "@/lib/owner-session";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SIZE = 10 * 1024 * 1024;

export async function POST(request: NextRequest) {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const origin = request.headers.get("origin");
  const expectedOrigin = new URL(request.url).origin;

  if (!origin || origin !== expectedOrigin) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  if (!(request.headers.get("content-type") || "")
    .includes("multipart/form-data")) {
    return NextResponse.json(
      { error: "Expected multipart form data" },
      { status: 415 }
    );
  }

  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_SIZE + 1024 * 1024) {
    return NextResponse.json(
      { error: "Upload too large" },
      { status: 413 }
    );
  }

  try {
    const form = await request.formData();
    const file = form.get("image");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required" },
        { status: 400 }
      );
    }

    if (
      file.size === 0 ||
      file.size > MAX_SIZE ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    ) {
      return NextResponse.json(
        { error: "Only JPEG, PNG or WebP under 10 MB" },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const metadata = await sharp(bytes, {
      limitInputPixels: 40_000_000,
    }).metadata();

    if (
      !metadata.width ||
      !metadata.height ||
      !["jpeg", "png", "webp"].includes(metadata.format || "")
    ) {
      return NextResponse.json(
        { error: "Invalid image format" },
        { status: 400 }
      );
    }

    const processed = await sharp(bytes)
      .rotate()
      .resize(1600, 1600, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .png()
      .toBuffer();

    const id = randomUUID();
    const directory = path.join(
      process.cwd(),
      ".local-media",
      "product-references"
    );

    await mkdir(directory, { recursive: true });
    await writeFile(
      path.join(directory, `${id}.png`),
      processed,
      { flag: "wx" }
    );

    return NextResponse.json({
      success: true,
      id,
      mimeType: "image/png",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process product image" },
      { status: 400 }
    );
  }
}