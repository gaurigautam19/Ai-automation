
import { randomUUID } from "node:crypto";
import { pool } from "../../db";
import { claimScheduledRun } from "./claim-run";
import { saveScheduledRunDrafts } from "./save-run-drafts";
import type { AgentResult } from "../run-three-agents";

const results: AgentResult[] = [
  {
    department: "Market Radar",
    title: "ROLLBACK TEST - Market",
    hook: "Test hook",
    content: "Rollback test content only.",
    riskNotes: "TEST ONLY",
    model: "test-model",
  },
  {
    department: "Content Engine",
    title: "ROLLBACK TEST - Content",
    hook: "Test hook",
    content: "Rollback test content only.",
    riskNotes: "TEST ONLY",
    model: "test-model",
  },
  {
    department: "Creative Studio",
    title: "ROLLBACK TEST - Creative",
    hook: "Test hook",
    content: "Rollback test content only.",
    riskNotes: "TEST ONLY",
    model: "test-model",
  },
];

async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.PUBLISHING_ENABLED !== "false"
  ) {
    throw new Error("Local test requires publishing disabled");
  }

  const claim = await claimScheduledRun(
    `rollback-test-${randomUUID()}`,
    "rollback-test",
    new Date()
  );

  if (!claim.claimed || claim.runId === null) {
    throw new Error("Unable to claim rollback test run");
  }

  const runId = claim.runId;
  const conflictingSlug = `scheduled-${runId}-2.md`;

  console.log("TEST RUN ID:", runId);

  // Create a temporary draft that conflicts with
  // the SECOND scheduled draft's deterministic slug.
  await pool.query(
    `
    INSERT INTO public.drafts
      (slug, title, department, channel, content, hook, status)
    VALUES
      ($1, 'ROLLBACK TEST CONFLICT', 'Content Engine',
       'Instagram', 'Temporary test record',
       'Test hook', 'Pending')
    `,
    [conflictingSlug]
  );

  let rejected = false;

  try {
    await saveScheduledRunDrafts(runId, results);
  } catch {
    rejected = true;
    console.log("PASS: Expected insert conflict rejected");
  }

  if (!rejected) {
    throw new Error("Expected transaction failure did not occur");
  }

  const check = await pool.query(
    `
    SELECT slug
    FROM public.drafts
    WHERE slug LIKE $1
    ORDER BY slug
    `,
    [`scheduled-${runId}-%`]
  );

  if (
    check.rows.length !== 1 ||
    check.rows[0].slug !== conflictingSlug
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

  console.log("PASS: First draft insert rolled back");
  console.log("PASS: Scheduled run remains Running");
  console.log("TEMPORARY CONFLICT SLUG:", conflictingSlug);
  console.log("ALL ROLLBACK TESTS PASSED");
}

main()
  .catch((error) => {
    console.error("TEST FAILED:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
