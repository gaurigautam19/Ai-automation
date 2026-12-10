
import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { signals } from "@/db/schema";
import { verifyOwnerSession } from "@/lib/owner-session";
import { fetchSemrushData } from "@/lib/connectors/semrush";
import { convertSemrushToSignals } from "@/lib/connectors/semrush-signals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (process.env.PUBLISHING_ENABLED !== "false") {
    return NextResponse.json(
      { error: "Publishing must be explicitly disabled." },
      { status: 403 }
    );
  }

  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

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
    payload.confirm !== "IMPORT_SEMRUSH" ||
    payload.confirmPaidApiUsage !== true
  ) {
    return NextResponse.json(
      { error: "Explicit paid API confirmation required." },
      { status: 403 }
    );
  }

  const apiKey = process.env.SEMRUSH_API_KEY?.trim();
  const domain = process.env.SEMRUSH_DOMAIN?.trim();
  const country = process.env.SEMRUSH_COUNTRY?.trim();

  if (!apiKey || !domain || !country) {
    return NextResponse.json(
      { error: "Semrush is not configured." },
      { status: 503 }
    );
  }

  try {
    const report = await fetchSemrushData({
      apiKey,
      domain,
      country,
    });

    const converted = convertSemrushToSignals(report);

    const saved = await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(630211, 3)`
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
      source: "Semrush",
      opportunitiesFound: converted.length,
      imported: saved.imported,
      duplicatesSkipped: saved.duplicates,
      aiTriggered: false,
      published: false,
    });
  } catch (error) {
    console.error(
      "Semrush import failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Semrush import failed." },
      { status: 502 }
    );
  }
}
