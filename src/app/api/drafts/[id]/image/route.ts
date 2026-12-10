import { NextRequest, NextResponse } from "next/server";
import { verifyOwnerSession } from "@/lib/owner-session";
import { db } from "@/db";
import { drafts, draftImages } from "@/db/schema";
import { eq } from "drizzle-orm";
import { access } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false"
  ) {
    return NextResponse.json(
      { error: "Image attachment available in safe development mode only" },
      { status: 403 }
    );
  }

  const origin = req.headers.get("origin");

  if (origin && origin !== req.nextUrl.origin) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const { id } = await params;
  const draftId = Number(id);

  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(draftId)) {
    return NextResponse.json(
      { error: "Invalid draft ID" },
      { status: 400 }
    );
  }

  let body: unknown;

  try {
    body = await req.json();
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

  const payload = body as Record<string, unknown>;
  const imageId = payload.imageId;

  if (
    payload.confirm !== "ATTACH_DRAFT_IMAGE" ||
    typeof imageId !== "string" ||
    !UUID_PATTERN.test(imageId)
  ) {
    return NextResponse.json(
      { error: "Invalid image attachment request" },
      { status: 400 }
    );
  }

  const imageDirectory = path.join(
    process.cwd(),
    ".local-media",
    "images"
  );

  let imageExists = false;

  for (const extension of ["jpg", "png", "webp"]) {
    try {
      await access(
        path.join(imageDirectory, `${imageId}.${extension}`)
      );
      imageExists = true;
      break;
    } catch {
      // Try another supported extension.
    }
  }

  if (!imageExists) {
    return NextResponse.json(
      { error: "Saved image not found" },
      { status: 404 }
    );
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [draft] = await tx
        .select({ id: drafts.id, status: drafts.status })
        .from(drafts)
        .where(eq(drafts.id, draftId))
        .for("update");

      if (!draft || draft.status !== "Pending") {
        return null;
      }

      const [attachment] = await tx
        .insert(draftImages)
        .values({ draftId, imageId })
        .onConflictDoUpdate({
          target: draftImages.draftId,
          set: { imageId, createdAt: new Date() },
        })
        .returning();

      return attachment;
    });

    if (!result) {
      return NextResponse.json(
        { error: "Draft not found or no longer Pending" },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      attachment: result,
      imageUrl: `/api/media/images/${imageId}`,
      requiresOwnerApproval: true,
      automaticPublishing: false,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to attach image" },
      { status: 500 }
    );
  }
}
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { id } = await params;
  const draftId = Number(id);

  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(draftId)) {
    return NextResponse.json(
      { error: "Invalid draft ID" },
      { status: 400 }
    );
  }

  try {
    const [attachment] = await db
      .select({
        imageId: draftImages.imageId,
        createdAt: draftImages.createdAt,
      })
      .from(draftImages)
      .where(eq(draftImages.draftId, draftId))
      .limit(1);

    if (!attachment) {
      return NextResponse.json({
        imageId: null,
        imageUrl: null,
      });
    }

    return NextResponse.json({
      imageId: attachment.imageId,
      imageUrl: `/api/media/images/${attachment.imageId}`,
      createdAt: attachment.createdAt,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to retrieve draft image" },
      { status: 500 }
    );
  }
}