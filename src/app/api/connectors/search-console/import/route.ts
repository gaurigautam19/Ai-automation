
import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { signals } from "@/db/schema";
import { verifyOwnerSession } from "@/lib/owner-session";

import { fetchSearchConsoleData } from
  "@/lib/connectors/google-search-console";

import { convertSearchConsoleToSignals } from
  "@/lib/connectors/search-console-signals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  // Never allow the import to publish content.
  if (process.env.PUBLISHING_ENABLED === "true") {
    return NextResponse.json(
      { error: "Disable publishing before importing." },
      { status: 403 }
    );
  }

  // Verify the authenticated owner.
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  // Require a browser request from this application.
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
    (body as Record<string, unknown>).confirm !==
      "IMPORT_SEARCH_CONSOLE"
  ) {
    return NextResponse.json(
      { error: "Manual confirmation required" },
      { status: 400 }
    );
  }

  // Credentials will be configured later.
  const accessToken = process.env.GSC_ACCESS_TOKEN;
  const siteUrl = process.env.GSC_SITE_URL;

  if (!accessToken || !siteUrl) {
    return NextResponse.json(
      { error: "Google Search Console is not configured." },
      { status: 503 }
    );
  }

  try {
    // Use completed reporting days, ending three days ago.
    const end = new Date();
    end.setUTCDate(end.getUTCDate() - 3);

    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 27);

    const startDate = start.toISOString().slice(0, 10);
    const endDate = end.toISOString().slice(0, 10);

    const result = await fetchSearchConsoleData({
      accessToken,
      siteUrl,
      startDate,
      endDate,
    });

    const converted = convertSearchConsoleToSignals(result);

    // Serialize imports and check existing matching signals.
    const saved = await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(630211, 1)`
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
      source: "Google Search Console",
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
      "Search Console import failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Search Console import failed." },
      { status: 502 }
    );
  }
}
