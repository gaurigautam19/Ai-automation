import { verifyOwnerSession } from "@/lib/owner-session";
import { db } from "@/db";
import {
  drafts,
  logs,
  publishingJobs,
  publications,
  draftImages,
  draftVideos,
} from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

class DecisionError extends Error {}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const host = req.headers.get("host") || "";

  const allowedHost =
    /^(127\.0\.0\.1|localhost):(?:3000|3001|3002|3003)$/.test(host);

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false" ||
    !allowedHost
  ) {
    return NextResponse.json(
      { error: "Local development only; publishing must be disabled" },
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

  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized. Owner login required." },
      { status: 401 }
    );
  }

  const { id } = await params;
  const draftId = Number(id);

  if (
    !/^[1-9]\d*$/.test(id) ||
    !Number.isSafeInteger(draftId)
  ) {
    return NextResponse.json(
      { error: "Invalid draft ID" },
      { status: 400 }
    );
  }

  let body: Record<string, unknown>;

  try {
    const parsed: unknown = await req.json();

    if (
      !parsed ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
      throw new Error("Invalid request body");
    }

    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request" },
      { status: 400 }
    );
  }

  if (
    body.decision !== "Approved" &&
    body.decision !== "Rejected"
  ) {
    return NextResponse.json(
      { error: "Invalid decision" },
      { status: 400 }
    );
  }

  const decision = body.decision;
  const autoPublish = body.autoPublish === true;

  if (autoPublish) {
    if (
      process.env.AUTO_PUBLISH_QUEUE_ENABLED !== "true" ||
      decision !== "Approved" ||
      body.confirm !== "APPROVE AND PUBLISH" ||
      body.destination !== "instagram" ||
      origin !== `http://${host}`
    ) {
      return NextResponse.json(
        {
          error: "Explicit Instagram publishing authorization required",
        },
        { status: 403 }
      );
    }
  } else if (body.confirm !== "CONFIRM") {
    return NextResponse.json(
      { error: "Confirmation required: type CONFIRM" },
      { status: 400 }
    );
  }

  try {
    const updated = await db.transaction(async (tx) => {
      const [draft] = await tx
        .update(drafts)
        .set({
          status: decision,
          reviewedBy: "Owner",
          decisionAt: new Date(),
        })
        .where(
          and(
            eq(drafts.id, draftId),
            eq(drafts.status, "Pending")
          )
        )
        .returning();

      if (!draft) return null;

      if (autoPublish) {
        if (
          draft.channel !== "Instagram" ||
          (draft.budgetImpact ?? 0) !== 0
        ) {
          throw new DecisionError(
            "Only organic Instagram drafts can be queued"
          );
        }

        const [image] = await tx
          .select()
          .from(draftImages)
          .where(eq(draftImages.draftId, draftId));

        const [video] = await tx
          .select()
          .from(draftVideos)
          .where(eq(draftVideos.draftId, draftId));

        if (image && video) {
          throw new DecisionError(
            "Ambiguous Instagram media attachments"
          );
        }

        if (!image && !video) {
          throw new DecisionError(
            "Instagram image or Reel attachment required"
          );
        }

        const [existingPublication] = await tx
          .select()
          .from(publications)
          .where(eq(publications.draftId, draftId));

        if (existingPublication) {
          throw new DecisionError(
            "Draft already has a publication attempt"
          );
        }

        const [job] = await tx
          .insert(publishingJobs)
          .values({
            draftId,
            destination: "instagram",
            status: "Queued",
            scheduledFor: new Date(),
          })
          .onConflictDoNothing()
          .returning();

        if (!job) {
          throw new DecisionError(
            "Publishing job already exists"
          );
        }

        await tx.insert(logs).values({
          type: "publish_queued",
          message:
            `Draft ${draftId} explicitly authorized ` +
            `for Instagram publication`,
        });
      }

      await tx.insert(logs).values({
        type: "decision",
        message:
          `${draft.slug} changed to ${decision} by Owner`,
      });

      return draft;
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Draft not found or already decided" },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      draft: updated,
      automaticPublishing: autoPublish,
      publishingStatus: autoPublish ? "Queued" : null,
    });
  } catch (error) {
    if (error instanceof DecisionError) {
      return NextResponse.json(
        { error: error.message },
        { status: 409 }
      );
    }

    console.error("[APPROVAL QUEUE]", error);

    return NextResponse.json(
      { error: "Unable to save decision" },
      { status: 500 }
    );
  }
}
