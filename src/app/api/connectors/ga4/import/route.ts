
import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { signals } from "@/db/schema";
import { verifyOwnerSession } from "@/lib/owner-session";
import { fetchGA4Data } from "@/lib/connectors/google-analytics";
import { convertGA4ToSignals } from "@/lib/connectors/ga4-signals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  // Safety: never import while publishing is enabled.
  if (process.env.PUBLISHING_ENABLED === "true") {
    return NextResponse.json(
      { error: "Disable publishing before importing." },
      { status: 403 }
    );
  }

  // Only an authenticated owner can import data.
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

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    (body as Record<string, unknown>).confirm !== "IMPORT_GA4"
  ) {
    return NextResponse.json(
      { error: "Manual confirmation required" },
      { status: 400 }
    );
  }

  // Credentials will be configured later.
  const accessToken = process.env.GA4_ACCESS_TOKEN?.trim();
  const propertyId = process.env.GA4_PROPERTY_ID?.trim();

  if (!accessToken || !propertyId) {
    return NextResponse.json(
      { error: "Google Analytics 4 is not configured." },
      { status: 503 }
    );
  }

  try {
    const end = new Date();
    end.setUTCDate(end.getUTCDate() - 3);

    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 27);

    const startDate = start.toISOString().slice(0, 10);
    const endDate = end.toISOString().slice(0, 10);

    const report = await fetchGA4Data({
      accessToken,
      propertyId,
      startDate,
      endDate,
    });

    const converted = convertGA4ToSignals(report);

    // Use a transaction and advisory lock to prevent
    // overlapping imports through this endpoint.
    const saved = await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(630211, 2)`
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
      source: "Google Analytics 4",
      startDate,
      endDate,
      opportunitiesFound: converted.length,
      imported: saved.imported,
      duplicatesSkipped: saved.duplicates,
      aiTriggered: false,
      published: false,
    });
  } catch (error) {
    console.error(
      "GA4 import failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Google Analytics 4 import failed." },
      { status: 502 }
    );
  }
}
