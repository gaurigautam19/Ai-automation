import { executeScheduledRun } from "./execute-run";
import { randomUUID } from "node:crypto";

async function main() {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false" ||
    process.env.SCHEDULER_EXECUTION_ENABLED !== "true" ||
    process.env.META_LIVE_IMPORT_ENABLED !== "true" ||
    process.env.NVIDIA_IMAGE_ENABLED !== "true"
  ) {
    throw new Error("Required safe test configuration is missing.");
  }

  const runKey = `integration-test-${randomUUID()}`;

  console.log("Starting full autonomous workflow test...");
  console.log("Run key:", runKey);

  const result = await executeScheduledRun(
    runKey,
    "integration-test-cron-workflow",
    new Date(),
    "Automatically research and create Instagram content using fresh analytics. Generate relevant content for owner review."
  );

  console.log(JSON.stringify(result, null, 2));

  process.exit(result.success ? 0 : 1);
}

main().catch(() => {
  console.error("Autonomous workflow test failed.");
  process.exit(1);
});
