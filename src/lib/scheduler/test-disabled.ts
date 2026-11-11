
import { executeScheduledRun } from "./execute-run";
import { pool } from "../../db";

async function main() {
  // Force the scheduler to remain disabled for this test.
  process.env.SCHEDULER_EXECUTION_ENABLED = "false";

  console.log("TEST: Scheduler must reject execution while disabled");

  try {
    await executeScheduledRun(
      "disabled-safety-test",
      "scheduler-safety-test",
      new Date(),
      "Generate a test Instagram content workflow."
    );

    throw new Error("SECURITY FAILURE: Scheduler executed while disabled");
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Scheduler execution is disabled"
    ) {
      console.log("PASS: Scheduler execution blocked");
      console.log("PASS: No AI generation was started");
      console.log("ALL SCHEDULER SAFETY TESTS PASSED");
    } else {
      throw error;
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;
});
