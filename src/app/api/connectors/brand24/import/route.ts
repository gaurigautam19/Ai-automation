
import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { signals } from "@/db/schema";
import { verifyOwnerSession } from "@/lib/owner-session";
import { fetchBrand24Summary } from "@/lib/connectors/brand24";
import { convertBrand24ToSignals } from "@/lib/connectors/brand24-signals";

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

  // Require an authenticated owner session.
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  // Reject cross-origin requests.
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

  // Explicit permission required for paid API usage.
  if (
    payload.confirm !== "IMPORT_BRAND24" ||
    payload.confirmPaidApiUsage !== true
  ) {
    return NextResponse.json(
      { error: "Explicit paid API confirmation required." },
      { status: 403 }
    );
  }

  const apiKey = process.env.BRAND24_API_KEY?.trim();
  const projectId = process.env.BRAND24_PROJECT_ID?.trim();

  if (!apiKey || !projectId) {
    return NextResponse.json(
      { error: "Brand24 is not configured." },
      { status: 503 }
    );
  }

  // Separate server-side safety switch.
  if (process.env.BRAND24_LIVE_IMPORT_ENABLED !== "true") {
    return NextResponse.json(
      { error: "Brand24 live importing is disabled." },
      { status: 403 }
    );
  }

  try {
    const report = await fetchBrand24Summary({
      apiKey,
      projectId,
    });

    const converted = convertBrand24ToSignals(report);

    const saved = await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(630211, 4)`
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
      source: "Brand24",
      opportunitiesFound: converted.length,
      imported: saved.imported,
      duplicatesSkipped: saved.duplicates,
      aiTriggered: false,
      published: false,
    });
  } catch (error) {
    console.error(
      "Brand24 import failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Brand24 import failed." },
      { status: 502 }
    );
  }
}
