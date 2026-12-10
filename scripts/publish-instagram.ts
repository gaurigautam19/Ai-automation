
import { loadEnvConfig } from "@next/env";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

async function main() {
  if (process.env.NODE_ENV !== "production") { throw new Error("Production mode required."); }
  loadEnvConfig(process.cwd(), false);

  const live = process.argv.includes("--live");
  const draftId = Number(process.argv[2]);

  if (!Number.isSafeInteger(draftId) || draftId <= 0) {
    throw new Error("Invalid draft ID.");
  }

  const destination = "instagram";

  const { db, pool } = await import("../src/db");
  const { drafts, publications, logs } =
    await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");

  try {
    const [draft] = await db
      .select()
      .from(drafts)
      .where(eq(drafts.id, draftId));

    if (!draft) {
      throw new Error("Draft not found.");
    }

    if (
      draft.status !== "Approved" ||
      !draft.reviewedBy ||
      !draft.decisionAt
    ) {
      throw new Error("Owner approval required.");
    }

    if ((draft.budgetImpact ?? 0) !== 0) {
      throw new Error("Only zero-budget publishing is supported.");
    }

    if (!/instagram/i.test(String(draft.channel))) {
      throw new Error("Draft is not assigned to Instagram.");
    }

    const existing = await db
      .select()
      .from(publications)
      .where(eq(publications.draftId, draftId));

    if (existing.length > 0) {
      throw new Error(
        "Publication attempt already exists. Manual review required."
      );
    }

    if (
      !process.env.INSTAGRAM_ACCESS_TOKEN ||
      !process.env.INSTAGRAM_ACCOUNT_ID
    ) {
      throw new Error("Instagram credentials are missing.");
    }

    const { publishApproved } =
      await import("../src/lib/publish");

    console.log("\n=== INSTAGRAM PUBLISHING PREFLIGHT ===");
    console.log("Draft ID:", draft.id);
    console.log("Title:", draft.title);
    console.log("Status:", draft.status);
    console.log("Approved by:", draft.reviewedBy);
    console.log("Channel:", draft.channel);
    console.log("Budget impact:", draft.budgetImpact ?? 0);
    console.log("Destination:", destination);
    console.log("Account ID:", process.env.INSTAGRAM_ACCOUNT_ID);
    console.log("Previous publication attempts:", existing.length);

    console.log("\nDraft content:\n");
    console.log(draft.content);

    if (!live) {
      console.log("\nPASS: Read-only preflight completed.");
      console.log("No publication attempted.");
      return;
    }

    if (
      process.env.LOCAL_PUBLISH_AUTHORIZED !== "true" ||
      process.env.PUBLISHING_ENABLED !== "true" ||
      process.env.OWNER_AUTH_ENABLED !== "true"
    ) {
      throw new Error("Live publishing is not authorized.");
    }

    if (!stdin.isTTY || !stdout.isTTY) {
      throw new Error("Interactive terminal required.");
    }

    const rl = createInterface({ input: stdin, output: stdout });

    let answer: string;

    try {
      answer = await rl.question(
        `\nType PUBLISH ${draftId} to authorize the live post: `
      );
    } finally {
      rl.close();
    }

    if (answer !== `PUBLISH ${draftId}`) {
      console.log("Publishing cancelled.");
      return;
    }

    const [claim] = await db
      .insert(publications)
      .values({
        draftId,
        destination,
        status: "Sending",
      })
      .onConflictDoNothing()
      .returning();

    if (!claim) {
      throw new Error("Duplicate publication prevented.");
    }

    let externalId: string;

    try {
      externalId = await publishApproved(draft, destination);
    } catch {
      await db
        .update(publications)
        .set({
          status: "Failed",
          error: "Publication failed or outcome uncertain.",
          finishedAt: new Date(),
        })
        .where(eq(publications.id, claim.id));

      await db.insert(logs).values({
        type: "publish_error",
        message: `Draft ${draftId} requires manual publication review.`,
      });

      console.error("FAILED OR UNCERTAIN: Check Instagram.");
      console.error("Do not retry automatically.");
      process.exitCode = 1;
      return;
    }

    console.log("Instagram external ID:", externalId);

    await db
      .update(publications)
      .set({
        status: "Published",
        externalId,
        finishedAt: new Date(),
      })
      .where(eq(publications.id, claim.id));

    await db.insert(logs).values({
      type: "publish",
      message: `Draft ${draftId} published to Instagram: ${externalId}`,
    });

    console.log("\nSUCCESS: Instagram publication completed.");

  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Unexpected error."
  );
  process.exitCode = 1;
});

