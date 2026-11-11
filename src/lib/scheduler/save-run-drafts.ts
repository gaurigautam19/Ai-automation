
import { db } from "@/db";
import { drafts, logs, scheduledRuns } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { AgentResult } from "@/lib/run-three-agents";

const EXPECTED_DEPARTMENTS = [
  "Market Radar",
  "Content Engine",
  "Creative Studio",
];

export async function saveScheduledRunDrafts(
  runId: number,
  results: AgentResult[]
) {
  if (!Number.isSafeInteger(runId) || runId <= 0) {
    throw new Error("Invalid run ID");
  }

  if (
    results.length !== 3 ||
    results.some(
      (result, index) =>
        result.department !== EXPECTED_DEPARTMENTS[index] ||
        typeof result.title !== "string" ||
        !result.title.trim() ||
        result.title.length > 300 ||
        typeof result.hook !== "string" ||
        !result.hook.trim() ||
        result.hook.length > 2000 ||
        typeof result.content !== "string" ||
        !result.content.trim() ||
        result.content.length > 20000 ||
        typeof result.riskNotes !== "string" ||
        result.riskNotes.length > 5000
    )
  ) {
    throw new Error("Invalid or incomplete agent results");
  }

  return db.transaction(async (tx) => {
    const [run] = await tx
      .select()
      .from(scheduledRuns)
      .where(eq(scheduledRuns.id, runId))
      .for("update");

    if (!run || run.status !== "Running") {
      throw new Error("Run is not active");
    }

    const created = [];

    for (let index = 0; index < results.length; index++) {
      const result = results[index];

      const slug = `scheduled-${runId}-${index + 1}.md`;

      const content = result.riskNotes
        ? `${result.content}\n\nUNVERIFIED REVIEW NOTES:\n${result.riskNotes}`
        : result.content;

      const [draft] = await tx
        .insert(drafts)
        .values({
          slug,
          title: result.title,
          department: result.department,
          channel: "Instagram",
          content,
          hook: result.hook,
          status: "Pending",
        })
        .returning();

      await tx.insert(logs).values({
        type: "draft_created",
        message: `Scheduled run ${runId} created Pending draft ${draft.id}`,
      });

      created.push({
        id: draft.id,
        department: draft.department,
        status: draft.status,
      });
    }

    const [completed] = await tx
      .update(scheduledRuns)
      .set({
        status: "Completed",
        completedDepartments: 3,
        finishedAt: new Date(),
        error: null,
      })
      .where(eq(scheduledRuns.id, runId))
      .returning({ id: scheduledRuns.id });

    if (!completed) {
      throw new Error("Unable to complete scheduled run");
    }

    return created;
  });
}
