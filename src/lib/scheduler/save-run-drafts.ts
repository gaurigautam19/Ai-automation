import { db } from "@/db";
import { drafts, scheduledRuns } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { EightAgentResult } from "@/lib/run-eight-agents";

export async function saveScheduledRunDrafts(
  runId: number,
  results: EightAgentResult[]
) {
  if (!Number.isSafeInteger(runId) || runId <= 0) {
    throw new Error("Invalid run ID");
  }

  if (!Array.isArray(results) || results.length === 0) {
    throw new Error("No agent results provided");
  }

  const insertedDrafts = [];

  for (let i = 0; i < results.length; i++) {
    const res = results[i];
    if (!res || !res.department) continue;

    const slug = `scheduled-${runId}-${i + 1}.md`;

    const [draft] = await db.insert(drafts).values({
      runId,
      slug,
      title: res.title || `${res.department} Draft`,
      hook: res.hook || "",
      content: res.content || "",
      department: res.department,
      channel: "Instagram",
      status: "Pending",
      riskNotes: res.riskNotes || null,
      createdAt: new Date(),
    }).returning();

    if (draft) {
      insertedDrafts.push(draft);
    }
  }

  await db.update(scheduledRuns)
    .set({ status: "Completed", completedAt: new Date() })
    .where(eq(scheduledRuns.id, runId));

  return insertedDrafts;
}
