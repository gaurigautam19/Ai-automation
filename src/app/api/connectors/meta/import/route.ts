
import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { signals } from "@/db/schema";
import { verifyOwnerSession } from "@/lib/owner-session";

import {
  fetchFacebookPage,
  fetchInstagramAccount,
  fetchInstagramMedia,
  fetchInstagramMediaInsights,
} from "@/lib/connectors/meta-social";

import {
  convertFacebookToSignals,
  convertInstagramToSignals,
  convertInstagramMediaToSignals,
} from "@/lib/connectors/meta-social-signals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  // Publishing must remain disabled.
  if (process.env.PUBLISHING_ENABLED !== "false") {
    return NextResponse.json(
      { error: "Publishing must be disabled." },
      { status: 403 }
    );
  }

  // Only the authenticated owner can import.
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  // Check same-origin requests.
  const origin = req.headers.get("origin");

  if (!origin || origin !== req.nextUrl.origin) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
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

  if (
    payload.confirm !== "IMPORT_META" ||
    (payload.platform !== "facebook" &&
      payload.platform !== "instagram")
  ) {
    return NextResponse.json(
      { error: "Valid platform and confirmation required." },
      { status: 400 }
    );
  }

  // Do not contact Meta until live import is enabled.
  if (process.env.META_LIVE_IMPORT_ENABLED !== "true") {
    return NextResponse.json(
      { error: "Meta live importing is disabled." },
      { status: 403 }
    );
  }

  const platform = payload.platform;

  try {
    let converted;

    if (platform === "facebook") {
      const accessToken =
        process.env.META_PAGE_ACCESS_TOKEN?.trim();

      const pageId =
        process.env.META_PAGE_ID?.trim();

      if (!accessToken || !pageId) {
        return NextResponse.json(
          { error: "Facebook is not configured." },
          { status: 503 }
        );
      }

      const report = await fetchFacebookPage({
        accessToken,
        pageId,
      });

      converted = convertFacebookToSignals(report);
    } else {
      const accessToken =
        process.env.INSTAGRAM_ACCESS_TOKEN?.trim();

      const accountId =
        process.env.INSTAGRAM_ACCOUNT_ID?.trim();

      if (!accessToken || !accountId) {
        return NextResponse.json(
          { error: "Instagram is not configured." },
          { status: 503 }
        );
      }

      const report = await fetchInstagramAccount({
        accessToken,
        accountId,
      });

      converted = convertInstagramToSignals(report);

      const media = await fetchInstagramMedia({
        accessToken,
        accountId,
        limit: 5,
      });

      for (const post of media) {
        const insights = await fetchInstagramMediaInsights({
          accessToken,
          mediaId: post.id,
        });

        converted.push(
          ...convertInstagramMediaToSignals(post, insights)
        );
      }
    }

    const saved = await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(630211, 5)`
      );

      let imported = 0;
      let duplicates = 0;

      for (const signal of converted) {
        const existing = await tx
          .select({ id: signals.id })
          .from(signals)
          .where(
            and(
              eq(signals.source, signal.source),
              eq(signals.title, signal.title),
              eq(signals.description, signal.description)
            )
          )
          .limit(1);

        if (existing.length > 0) {
          duplicates++;
          continue;
        }

        await tx.insert(signals).values({
          source: signal.source,
          title: signal.title,
          description: signal.description,
          score: signal.score,
          status: "New",
        });

        imported++;
      }

      return { imported, duplicates };
    });

    return NextResponse.json({
      success: true,
      platform,
      signalsFound: converted.length,
      imported: saved.imported,
      duplicatesSkipped: saved.duplicates,
      aiTriggered: false,
      published: false,
    });
  } catch (error) {
    console.error(
      "Meta import failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return NextResponse.json(
      { error: "Meta import failed." },
      { status: 502 }
    );
  }
}
