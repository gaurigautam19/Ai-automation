import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { signals } from "@/db/schema";

import {
  fetchInstagramAccount,
  fetchInstagramMedia,
  fetchInstagramMediaInsights,
} from "@/lib/connectors/meta-social";

import {
  convertInstagramToSignals,
  convertInstagramMediaToSignals,
} from "@/lib/connectors/meta-social-signals";

export async function collectInstagramSignals() {
  if (process.env.PUBLISHING_ENABLED !== "false") {
    throw new Error("Publishing must remain disabled.");
  }

  if (process.env.META_LIVE_IMPORT_ENABLED !== "true") {
    throw new Error("Meta live importing is disabled.");
  }

  const accessToken =
    process.env.INSTAGRAM_ACCESS_TOKEN?.trim();

  const accountId =
    process.env.INSTAGRAM_ACCOUNT_ID?.trim();

  if (!accessToken || !accountId) {
    throw new Error("Instagram is not configured.");
  }

  const report = await fetchInstagramAccount({
    accessToken,
    accountId,
  });

  const converted = convertInstagramToSignals(report);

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

  return {
    success: true,
    platform: "instagram",
    collectedAt: new Date().toISOString(),
    signalsFound: converted.length,
    imported: saved.imported,
    duplicatesSkipped: saved.duplicates,
    signals: converted,
    aiTriggered: false,
    published: false,
  };
}
