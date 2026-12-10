import { verifyOwnerSession } from "@/lib/owner-session";

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { drafts, logs } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export const runtime = "nodejs";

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
  // Development-only protection

  // Development-only protection.
  // Permit the locally configured development ports, but
  // reject remote hosts and cross-origin browser requests.
  const host = req.headers.get("host") || "";
  const allowedHost =
    /^(127\.0\.0\.1|localhost):(?:3000|3001|3002|3003)$/.test(host);

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false" ||
    !allowedHost
  ) {
    return NextResponse.json(
      {
        error:
          "Local development only; publishing must be disabled",
      },
      { status: 403 }
    );
  }

  const origin = req.headers.get("origin");

  if (origin) {
    let validOrigin = false;

    try {
      const parsed = new URL(origin);
      validOrigin =
        parsed.protocol === "http:" &&
        parsed.host === host;
    } catch {
      validOrigin = false;
    }

    if (!validOrigin) {
      return NextResponse.json(
        { error: "Invalid request origin" },
        { status: 403 }
      );
    }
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

  if (payload.confirm !== "SAVE_DRAFT_EDIT") {
    return NextResponse.json(
      { error: "Manual edit confirmation required" },
      { status: 403 }
    );
  }

  if (
    typeof payload.title !== "string" ||
    !payload.title.trim() ||
    payload.title.length > 300 ||
    typeof payload.hook !== "string" ||
    payload.hook.length > 2000 ||
    typeof payload.content !== "string" ||
    !payload.content.trim() ||
    payload.content.length > 30000
  ) {
    return NextResponse.json(
      { error: "Invalid draft fields" },
      { status: 400 }
    );
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(drafts)
        .set({
          title: (payload.title as string).trim(),
          hook: payload.hook as string,
          content: payload.content as string,
        })
        .where(
          and(
            eq(drafts.id, draftId),
            eq(drafts.status, "Pending")
          )
        )
        .returning();

      if (!updated) return null;

      await tx.insert(logs).values({
        type: "draft_edited",
        message: `Pending draft ${draftId} manually edited`,
      });

      return updated;
    });

    if (!result) {
      return NextResponse.json(
        { error: "Draft not found or no longer Pending" },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      draft: result,
      automaticPublishing: false,
      requiresOwnerApproval: true,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to update draft" },
      { status: 500 }
    );
  }
}

