
import { randomUUID } from "node:crypto";
import { executeScheduledRun } from "./execute-run";

async function main() {
  const runKey = `manual-e2e-${randomUUID()}`;
  const jobName = "manual-eight-agent-e2e";

  const scenario =
    "Create a social media campaign for a small ecommerce " +
    "store selling reusable water bottles. Focus on practical " +
    "product benefits and helpful customer education. " +
    "Do not invent statistics, sales, or customer reviews.";

  console.log("====================================");
  console.log("EIGHT-AGENT LIVE INTEGRATION TEST");
  console.log("====================================");
  console.log("Run Key:", runKey);
  console.log("Publishing: DISABLED");
  console.log("Database saving: ENABLED");
  console.log("Owner approval: REQUIRED");
  console.log("");

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false" ||
    process.env.SCHEDULER_EXECUTION_ENABLED !== "true"
  ) {
    console.error("TEST STOPPED: Unsafe environment settings.");
    process.exitCode = 1;
    return;
  }

  const start = Date.now();

  try {
    const result = await executeScheduledRun(
      runKey,
      jobName,
      new Date(),
      scenario
    );

    console.log("\n--- EXECUTION RESULT ---");
    console.log("Success:", result.success);
    console.log("Run ID:", result.runId);
    console.log("Status:", result.status);
    console.log(
      "Completed departments:",
      result.completedDepartments
    );
    console.log("Saved drafts:", result.savedDraftCount);
    console.log(
      "Elapsed seconds:",
      Math.round((Date.now() - start) / 1000)
    );

    if (
      result.success &&
      result.status === "Completed" &&
      result.completedDepartments === 8 &&
      result.savedDraftCount === 8
    ) {
      console.log("\nTEST PASSED");
      console.log("Eight real AI drafts saved to PostgreSQL.");
      console.log("All drafts require owner review.");
    } else {
      console.error("\nTEST FAILED");
      console.error(
        "Reason:",
        result.errorDetails || "Unknown"
      );
      process.exitCode = 1;
    }
  } catch (error: unknown) {
    console.error("\nTEST FAILED");
    console.error(
      error instanceof Error ? error.message : "Unknown error"
    );
    process.exitCode = 1;
  }
}

main()
  .then(() => {
    process.exit(process.exitCode || 0);
  })
  .catch(() => {
    console.error("Unexpected test failure");
    process.exit(1);
  });

