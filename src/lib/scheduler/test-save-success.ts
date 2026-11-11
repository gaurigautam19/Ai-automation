
import { randomUUID } from "node:crypto";
import { pool } from "../../db";
import { claimScheduledRun } from "./claim-run";
import { saveScheduledRunDrafts } from "./save-run-drafts";
import type { AgentResult } from "../run-three-agents";

const results: AgentResult[] = [
  {
    department: "Market Radar",
    title: "SCHEDULER TEST - Market Analysis",
    hook: "Test market hook",
    content: "Simulated market research. Not for publication.",
    riskNotes: "TEST ONLY.",
    model: "test-model",
  },
  {
    department: "Content Engine",
    title: "SCHEDULER TEST - Educational Post",
    hook: "Test content hook",
    content: "Simulated educational caption. Not for publication.",
    riskNotes: "TEST ONLY.",
    model: "test-model",
  },
  {
    department: "Creative Studio",
    title: "SCHEDULER TEST - Storyboard",
    hook: "Test creative hook",
    content: "Simulated 15-second storyboard. Not for publication.",
    riskNotes: "TEST ONLY.",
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

  const runKey = `manual-save-test-${randomUUID()}`;

  console.log("TEST 1: Claim a new test run");

  const claim = await claimScheduledRun(
    runKey,
    "manual-save-test",
    new Date()
  );

  if (!claim.claimed || claim.runId === null) {
    throw new Error("Unable to claim test run");
  }

  const runId = claim.runId;
  console.log("Test run ID:", runId);

  console.log("TEST 2: Save three Pending drafts");

  const saved = await saveScheduledRunDrafts(runId, results);

  if (saved.length !== 3) {
    throw new Error("Expected exactly three saved drafts");
  }

  console.log("Saved drafts:", saved);

  console.log("TEST 3: Verify database state");

  const run = await pool.query(
    `SELECT status, completed_departments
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

  if (
    run.rows[0]?.status !== "Completed" ||
    run.rows[0]?.completed_departments !== 3 ||
    drafts.rows.length !== 3 ||
    drafts.rows.some((draft) => draft.status !== "Pending")
  ) {
    throw new Error("Database verification failed");
  }

  console.log("Run status:", run.rows[0].status);
  console.log("Verified Pending drafts:", drafts.rows.length);
  console.log("TEST RUN ID FOR CLEANUP:", runId);
  console.log("ALL DRAFT-SAVING TESTS PASSED");
}

main()
  .catch((error) => {
    console.error("TEST FAILED:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
