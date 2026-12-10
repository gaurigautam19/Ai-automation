import { executeScheduledRun } from "@/lib/scheduler/execute-run";
import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { drafts, draftImages } from "@/db/schema";
import { eq } from "drizzle-orm";

async function main() {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false" ||
    process.env.SCHEDULER_EXECUTION_ENABLED !== "true"
  ) {
    throw new Error("Unsafe scheduler configuration");
  }

  const runKey = `dailus-market-test-${randomUUID()}`;

  console.log("Starting complete Dailus Retail workflow");
  console.log("Run key:", runKey);

  const result = await executeScheduledRun(
    runKey,
    "daily-cron-workflow",
    new Date(),
    "Automatically research market trends, select a real Dailus Retail product, and create a complete Instagram marketing post for owner approval."
  );

  console.log(JSON.stringify(result, null, 2));

  if (!result.success || result.runId === null) {
    throw new Error("Scheduled workflow failed");
  }

  const saved = await db
    .select({
      id: drafts.id,
      title: drafts.title,
      department: drafts.department,
      status: drafts.status,
      requiresOwnerApproval: drafts.requiresOwnerApproval,
      imageId: draftImages.imageId
    })
    .from(drafts)
    .leftJoin(
      draftImages,
      eq(drafts.id, draftImages.draftId)
    )
    .where(
      eq(drafts.scheduledRunId, result.runId)
    );

  const post = saved.find(
    draft => draft.department === "Content Engine"
  );

  console.log("=== FINAL POST VERIFICATION ===");

  console.log(JSON.stringify({
    runId: result.runId,
    totalDrafts: saved.length,
    contentDraft: post,
    imageAttached: Boolean(post?.imageId),
    ownerApprovalRequired: post?.requiresOwnerApproval,
    published: false
  }, null, 2));

  const verified =
    saved.length === 8 &&
    Boolean(post?.imageId) &&
    saved.every(
      draft =>
        draft.status === "Pending" &&
        draft.requiresOwnerApproval === true
    );

  process.exit(verified ? 0 : 1);
}

main().catch(error => {
  console.error(
    error instanceof Error
      ? error.message
      : "Integration test failed"
  );

  process.exit(1);
});
