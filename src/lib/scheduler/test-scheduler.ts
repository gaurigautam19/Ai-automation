
import { randomUUID } from "node:crypto";
import { claimScheduledRun } from "./claim-run";
import {
  completeScheduledRun,
  failScheduledRun,
} from "./finish-run";
import { pool } from "../../db";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  let isLocalDatabase = false;

  if (databaseUrl) {
    try {
      const parsed = new URL(databaseUrl);
      const databaseName = decodeURIComponent(
        parsed.pathname.replace(/^\/+/, "")
      );

      isLocalDatabase =
        ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname) &&
        databaseName === "app_agents_db";
    } catch {
      isLocalDatabase = false;
    }
  }

  if (
    process.env.NODE_ENV === "production" ||
    process.env.PUBLISHING_ENABLED !== "false" ||
    !isLocalDatabase
  ) {
    throw new Error(
      "Test requires local app_agents_db and publishing disabled"
    );
  }

  const testId = `manual-test-${randomUUID()}`;
  const successKey = `${testId}-success`;
  const failureKey = `${testId}-failure`;
  const scheduledFor = new Date();

  try {
    console.log("TEST 1: Claim a new scheduled run");

    const first = await claimScheduledRun(
      successKey,
      "scheduler-test",
      scheduledFor
    );

    if (
      !first.claimed ||
      first.runId === null ||
      first.executionToken === null
    ) {
      throw new Error("First claim failed");
    }

    console.log("PASS: New run claimed:", first.runId);

    console.log("TEST 2: Reject duplicate claim");

    const duplicate = await claimScheduledRun(
      successKey,
      "scheduler-test",
      scheduledFor
    );

    if (duplicate.claimed || duplicate.reason !== "already_exists") {
      throw new Error("Duplicate protection failed");
    }

    console.log("PASS: Duplicate claim rejected");

    console.log("TEST 3: Complete the first run with eight departments");

    const completed = await completeScheduledRun(
      first.runId,
      first.executionToken,
      8
    );

    if (!completed) {
      throw new Error("Completion update failed");
    }

    const completedCheck = await pool.query(
      `SELECT status, completed_departments, finished_at,
              lease_expires_at
       FROM public.scheduled_runs
       WHERE id = $1`,
      [first.runId]
    );

    const completedLocks = await pool.query(
      `SELECT COUNT(*)::int AS count
       FROM public.job_locks
       WHERE run_id = $1`,
      [first.runId]
    );

    if (
      completedCheck.rows[0]?.status !== "Completed" ||
      Number(completedCheck.rows[0]?.completed_departments) !== 8 ||
      !completedCheck.rows[0]?.finished_at ||
      completedCheck.rows[0]?.lease_expires_at !== null ||
      Number(completedLocks.rows[0]?.count) !== 0
    ) {
      throw new Error("Completed run database verification failed");
    }

    console.log("PASS: Run completed and lock released");

    console.log("TEST 4: Claim and fail a separate run");

    const second = await claimScheduledRun(
      failureKey,
      "scheduler-test",
      scheduledFor
    );

    if (
      !second.claimed ||
      second.runId === null ||
      second.executionToken === null
    ) {
      throw new Error("Second claim failed");
    }

    const failed = await failScheduledRun(
      second.runId,
      second.executionToken,
      "Intentional scheduler test failure",
      1
    );

    if (!failed) {
      throw new Error("Failure update failed");
    }

    const failedCheck = await pool.query(
      `SELECT status, completed_departments, finished_at, error,
              lease_expires_at
       FROM public.scheduled_runs
       WHERE id = $1`,
      [second.runId]
    );

    const failedLocks = await pool.query(
      `SELECT COUNT(*)::int AS count
       FROM public.job_locks
       WHERE run_id = $1`,
      [second.runId]
    );

    if (
      failedCheck.rows[0]?.status !== "Failed" ||
      Number(failedCheck.rows[0]?.completed_departments) !== 1 ||
      !failedCheck.rows[0]?.finished_at ||
      failedCheck.rows[0]?.error !== "Intentional scheduler test failure" ||
      failedCheck.rows[0]?.lease_expires_at !== null ||
      Number(failedLocks.rows[0]?.count) !== 0
    ) {
      throw new Error("Failed run database verification failed");
    }

    console.log("PASS: Failed run recorded and lock released");
    console.log("ALL SCHEDULER TESTS PASSED");

  } finally {
    await pool.query(
      `DELETE FROM public.scheduled_runs
       WHERE job_name = 'scheduler-test'
         AND run_key IN ($1, $2)`,
      [successKey, failureKey]
    );

    console.log("Temporary scheduler test records cleaned up.");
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
