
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
    title: `ROLLBACK TEST - ${department}`,
    hook: `Test hook for ${department}`,
    content: `Rollback test content for ${department}.`,
    riskNotes: "TEST ONLY",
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

  const claim = await claimScheduledRun(
    `rollback-test-${randomUUID()}`,
    "rollback-test",
    new Date()
  );

 if (
  !claim.claimed ||
  claim.runId === null ||
  claim.executionToken === null
) {
  throw new Error("Unable to claim rollback test run");
}

 const runId = claim.runId;
const executionToken = claim.executionToken;
const conflictingSlug = `scheduled-${runId}-2.md`;
  console.log("TEST RUN ID:", runId);

  try {
    // Create the temporary conflicting draft.
    await pool.query(
      `INSERT INTO public.drafts
        (slug, title, department, channel, content, hook, status)
       VALUES
        ($1, 'ROLLBACK TEST CONFLICT', 'Content Engine',
         'Instagram', 'Temporary test record', 'Test hook', 'Pending')`,
      [conflictingSlug]
    );

    let rejected = false;

    try {
     await saveScheduledRunDrafts(
  runId,
  executionToken,
  results
);
    } catch {
      rejected = true;
    }

    if (!rejected) {
      throw new Error("Expected transaction failure did not occur");
    }

    // The attempted transaction must leave no partial inserts.
    const drafts = await pool.query(
      `SELECT slug FROM public.drafts
       WHERE slug LIKE $1 ORDER BY slug`,
      [`scheduled-${runId}-%`]
    );

    if (
      drafts.rows.length !== 1 ||
      drafts.rows[0].slug !== conflictingSlug
    ) {
      throw new Error("Transaction rollback verification failed");
    }

    const run = await pool.query(
      "SELECT status FROM public.scheduled_runs WHERE id = $1",
      [runId]
    );

    if (run.rows[0]?.status !== "Running") {
      throw new Error("Run status unexpectedly changed");
    }

    console.log("PASS: Partial inserts rolled back");
    console.log("PASS: Run remained Running");
    console.log("ALL ROLLBACK TESTS PASSED");
  } finally {
    // Remove only this test's temporary draft.
    await pool.query(
      `DELETE FROM public.drafts
       WHERE slug = $1
         AND title = 'ROLLBACK TEST CONFLICT'
         AND status = 'Pending'`,
      [conflictingSlug]
    );

    // Remove only the uniquely claimed test run.
    await pool.query(
      `DELETE FROM public.scheduled_runs
       WHERE id = $1
         AND job_name = 'rollback-test'
         AND run_key LIKE 'rollback-test-%'`,
      [runId]
    );

    console.log("Temporary rollback test records cleaned up.");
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
