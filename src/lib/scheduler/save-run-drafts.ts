
import { db } from "@/db";
import { drafts, scheduledRuns, jobLocks, draftImages } from "@/db/schema";
import { and, eq, gt } from "drizzle-orm";
import {
  EIGHT_DEPARTMENTS,
  type EightAgentResult,
} from "@/lib/run-eight-agents";

export async function saveScheduledRunDrafts(
  runId: number,
  executionToken: string,
  results: EightAgentResult[],
  automaticImageId?: string
) {
  if (
    !Number.isSafeInteger(runId) ||
    runId <= 0 ||
    !/^[a-f0-9-]{36}$/i.test(executionToken)
  ) {
    throw new Error("Invalid run ownership parameters");
  }

  if (
    !Array.isArray(results) ||
    results.length !== EIGHT_DEPARTMENTS.length
  ) {
    throw new Error("Expected exactly eight agent results");
  }

  for (let i = 0; i < results.length; i++) {
    const res = results[i];

    if (
      !res ||
      res.department !== EIGHT_DEPARTMENTS[i] ||
      typeof res.title !== "string" ||
      !res.title.trim() ||
      typeof res.hook !== "string" ||
      !res.hook.trim() ||
      typeof res.content !== "string" ||
      !res.content.trim() ||
      typeof res.riskNotes !== "string"
    ) {
      throw new Error(`Invalid agent result at position ${i + 1}`);
    }
  }

  return db.transaction(async (tx) => {
    const [run] = await tx
      .select()
      .from(scheduledRuns)
      .where(eq(scheduledRuns.id, runId))
      .for("update");

    if (
      !run ||
      run.status !== "Running" ||
      run.executionToken !== executionToken ||
      !run.leaseExpiresAt ||
      run.leaseExpiresAt <= new Date()
    ) {
      throw new Error("Scheduled run ownership is invalid or expired");
    }

    const insertedDrafts = [];

    for (let i = 0; i < results.length; i++) {
      const res = results[i];

      const [draft] = await tx
        .insert(drafts)
        .values({
          slug: `scheduled-${runId}-${i + 1}.md`,
          title: res.title,
          hook: res.hook,
          content: res.content,
         
          department: res.department,
          channel: "Instagram",
          status: "Pending",

          riskNotes: res.riskNotes,
          complianceFlags: JSON.stringify(res.complianceFlags),
          requiresOwnerApproval: true,
          aiModel: res.model,
          seoScore: res.seoScore,
          scheduledRunId: runId,

          createdAt: new Date(),

        })
        .returning();

      if (!draft) {
        throw new Error(`Failed to save draft for ${res.department}`);
      }


      if (
        automaticImageId &&
        res.department === "Content Engine"
      ) {
        await tx.insert(draftImages).values({
          draftId: draft.id,
          imageId: automaticImageId
        });
      }

      insertedDrafts.push(draft);
  
    }

    const [completed] = await tx
      .update(scheduledRuns)
      .set({
        status: "Completed",
        completedDepartments: results.length,
        finishedAt: new Date(),
        leaseExpiresAt: null,
        error: null,
      })
      .where(
        and(
          eq(scheduledRuns.id, runId),
          eq(scheduledRuns.executionToken, executionToken),
          eq(scheduledRuns.status, "Running"),
          gt(scheduledRuns.leaseExpiresAt, new Date())
        )
      )
      .returning({ id: scheduledRuns.id });

    if (!completed) {
      throw new Error("Failed to complete owned scheduled run");
    }

   const [releasedLock] = await tx
  .delete(jobLocks)
  .where(
    and(
      eq(jobLocks.jobName, run.jobName),
      eq(jobLocks.runId, runId)
    )
  )
  .returning({
    jobName: jobLocks.jobName,
  });

if (!releasedLock) {
  throw new Error(
    "Failed to release scheduled job lock"
  );
}

    return insertedDrafts;
  });
}
