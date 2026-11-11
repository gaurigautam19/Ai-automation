
import { claimScheduledRun } from "./claim-run";
import {
  completeScheduledRun,
  failScheduledRun,
} from "./finish-run";
import { pool } from "../../db";

async function main() {
  const testId = `manual-test-${Date.now()}`;
  const scheduledFor = new Date();

  try {
    console.log("TEST 1: Claim a new scheduled run");

    const first = await claimScheduledRun(
      `${testId}-success`,
      "scheduler-test",
      scheduledFor
    );

    console.log(first);

    if (!first.claimed || first.runId === null) {
      throw new Error("First claim failed");
    }

    console.log("TEST 2: Reject duplicate claim");

    const duplicate = await claimScheduledRun(
      `${testId}-success`,
      "scheduler-test",
      scheduledFor
    );

    console.log(duplicate);

    if (duplicate.claimed || duplicate.reason !== "already_exists") {
      throw new Error("Duplicate protection failed");
    }

    console.log("TEST 3: Complete the first run");

    const completed = await completeScheduledRun(first.runId, 3);
    console.log("Completed:", completed);

    if (!completed) {
      throw new Error("Completion update failed");
    }

    console.log("TEST 4: Claim and fail a separate run");

    const second = await claimScheduledRun(
      `${testId}-failure`,
      "scheduler-test",
      scheduledFor
    );

    if (!second.claimed || second.runId === null) {
      throw new Error("Second claim failed");
    }

    const failed = await failScheduledRun(
      second.runId,
      "Intentional scheduler test failure",
      1
    );

    console.log("Failed:", failed);

    if (!failed) {
      throw new Error("Failure update failed");
    }

    console.log("ALL SCHEDULER TESTS PASSED");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;
});
