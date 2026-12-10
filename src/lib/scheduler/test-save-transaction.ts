
import { saveScheduledRunDrafts } from "./save-run-drafts";
import { pool } from "../../db";
import {
  EIGHT_DEPARTMENTS,
  type EightAgentResult,
} from "../run-eight-agents";

const results: EightAgentResult[] = EIGHT_DEPARTMENTS.map(
  (department) => ({
    department,
    title: `Test ${department}`,
    hook: `Test hook for ${department}`,
    content: `Simulated content for ${department}.`,
    riskNotes: "Test content only.",
    model: "test-model",
    seoScore: 75,
    complianceFlags: [],
    requiresOwnerApproval: true,
  })
);

async function main() {
  try {
    console.log("TEST: Reject nonexistent scheduled run");

    let rejected = false;

    try {
      await saveScheduledRunDrafts(
        2147483647,
        "00000000-0000-4000-8000-000000000001",
        results
      );
    } catch (error) {
      rejected = true;

      if (
        !(error instanceof Error) ||
        ![
          "Scheduled run ownership is invalid or expired",
          "Scheduled run is not active",
        ].includes(error.message)
      ) {
        throw error;
      }
    }

    if (!rejected) {
      throw new Error("Invalid run was accepted");
    }

    console.log("PASS: Nonexistent run rejected");
    console.log("ALL TRANSACTION GUARD TESTS PASSED");

  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;
});
