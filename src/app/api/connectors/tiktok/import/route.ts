
import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { signals } from "@/db/schema";
import { verifyOwnerSession } from "@/lib/owner-session";

import { fetchTikTokAccount } from "@/lib/connectors/tiktok";
import { convertTikTokToSignals } from "@/lib/connectors/tiktok-signals";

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

  // Require same-origin requests.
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

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  const payload = body as Record<string, unknown>;

  if (payload.confirm !== "IMPORT_TIKTOK") {
    return NextResponse.json(
      { error: "TikTok import confirmation required." },
      { status: 400 }
    );
  }

  // Never contact TikTok unless explicitly enabled.
  if (process.env.TIKTOK_LIVE_IMPORT_ENABLED !== "true") {
    return NextResponse.json(
      { error: "TikTok live importing is disabled." },
      { status: 403 }
    );
  }

  const accessToken =
    process.env.TIKTOK_ACCESS_TOKEN?.trim();

  if (!accessToken) {
    return NextResponse.json(
      { error: "TikTok is not configured." },
      { status: 503 }
    );
  }

  try {
    // Stats require additional TikTok authorization.
    const includeStats =
      process.env.TIKTOK_INCLUDE_STATS === "true";

    const report = await fetchTikTokAccount({
      accessToken,
      includeStats,
    });

    const converted = convertTikTokToSignals(report);

    if (converted.length === 0) {
      return NextResponse.json({
        success: true,
        platform: "tiktok",
        signalsFound: 0,
        imported: 0,
        duplicatesSkipped: 0,
        aiTriggered: false,
        published: false,
      });
    }

    const saved = await db.transaction(async (tx) => {
      // TikTok-specific transaction lock.
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(630211, 6)`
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
      platform: "tiktok",
      signalsFound: converted.length,
      imported: saved.imported,
      duplicatesSkipped: saved.duplicates,
      aiTriggered: false,
      published: false,
    });
  } catch (error) {
    console.error(
      "TikTok import failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return NextResponse.json(
      { error: "TikTok import failed." },
      { status: 502 }
    );
  }
}

