
import { randomUUID } from "node:crypto";
import { pool } from "../../db";
import { claimScheduledRun } from "./claim-run";
import { saveScheduledRunDrafts } from "./save-run-drafts";
import {
  EIGHT_DEPARTMENTS,
  type EightAgentResult,
} from "../run-eight-agents";

const results: EightAgentResult[] = EIGHT_DEPARTMENTS.map(
  (department) => ({
    department,
    title: `SCHEDULER TEST - ${department}`,
    hook: `Test hook for ${department}`,
    content: `Simulated content for ${department}. Not for publication.`,
    riskNotes: "TEST ONLY. NOT FOR PUBLICATION.",
    model: "test-model",
    seoScore: 75,
    complianceFlags: [],
    requiresOwnerApproval: true,
  })
);

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  let isLocalDevelopmentDatabase = false;

  if (databaseUrl) {
    try {
      const parsed = new URL(databaseUrl);
      const databaseName = decodeURIComponent(
        parsed.pathname.replace(/^\/+/, "")
      );

      isLocalDevelopmentDatabase =
        ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname) &&
        databaseName === "app_agents_db";
    } catch {
      isLocalDevelopmentDatabase = false;
    }
  }

  if (
    process.env.NODE_ENV === "production" ||
    process.env.PUBLISHING_ENABLED !== "false" ||
    !isLocalDevelopmentDatabase
  ) {
    throw new Error(
      "Test requires local app_agents_db and publishing disabled"
    );
  }

  const runKey = `manual-save-test-${randomUUID()}`;
  let runId: number | null = null;

  try {
    console.log("TEST 1: Claim a new test run");

    const claim = await claimScheduledRun(
      runKey,
      "manual-save-test",
      new Date()
    );

    if (
      !claim.claimed ||
      claim.runId === null ||
      claim.executionToken === null
    ) {
      throw new Error("Unable to claim test run with execution ownership");
    }

    runId = claim.runId;
    const executionToken = claim.executionToken;

    console.log("Test run ID:", runId);
    console.log("Execution token generated successfully");

    console.log("TEST 2: Save eight Pending drafts");

    const saved = await saveScheduledRunDrafts(
      runId,
      executionToken,
      results
    );

    if (saved.length !== 8) {
      throw new Error("Expected exactly eight saved drafts");
    }

    console.log("Saved draft count:", saved.length);

    console.log("TEST 3: Verify database state");

    const run = await pool.query(
      `SELECT status, completed_departments, execution_token,
              lease_expires_at
       FROM public.scheduled_runs
       WHERE id = $1`,
      [runId]
    );

    const drafts = await pool.query(
      `SELECT id, department, status
       FROM public.drafts
       WHERE slug LIKE $1
       ORDER BY id`,
      [`scheduled-${runId}-%`]
    );

    const locks = await pool.query(
      `SELECT job_name
       FROM public.job_locks
       WHERE run_id = $1`,
      [runId]
    );

    if (
      run.rows[0]?.status !== "Completed" ||
      Number(run.rows[0]?.completed_departments) !== 8 ||
      run.rows[0]?.execution_token !== executionToken ||
      run.rows[0]?.lease_expires_at !== null ||
      drafts.rows.length !== 8 ||
      drafts.rows.some((draft) => draft.status !== "Pending") ||
      locks.rows.length !== 0
    ) {
      throw new Error("Database verification failed");
    }

    console.log("Run status:", run.rows[0].status);
    console.log("Completed departments:", run.rows[0].completed_departments);
    console.log("Verified Pending drafts:", drafts.rows.length);
    console.log("Remaining job locks:", locks.rows.length);

    console.log("ALL EIGHT-AGENT DRAFT-SAVING TESTS PASSED");

  } finally {
    if (runId !== null) {
      const cleanup = await pool.query(
        `DELETE FROM public.drafts d
         WHERE d.slug LIKE $1
           AND NOT EXISTS (
             SELECT 1
             FROM public.publications p
             WHERE p.draft_id = d.id
           )
         RETURNING d.id`,
        [`scheduled-${runId}-%`]
      );

      const remaining = await pool.query(
        `SELECT COUNT(*)::int AS count
         FROM public.drafts
         WHERE slug LIKE $1`,
        [`scheduled-${runId}-%`]
      );

      if (remaining.rows[0].count === 0) {
        await pool.query(
          `DELETE FROM public.scheduled_runs
           WHERE id = $1
             AND job_name = 'manual-save-test'
             AND run_key = $2`,
          [runId, runKey]
        );
      } else {
        console.warn(
          "Test run retained because associated drafts remain."
        );
      }

      console.log(
        "Temporary unpublished drafts cleaned:",
        cleanup.rowCount
      );
    }
  }
}

main()
  .catch((error) => {
    console.error("TEST FAILED:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
