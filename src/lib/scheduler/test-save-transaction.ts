
import { saveScheduledRunDrafts } from "./save-run-drafts";
import { pool } from "../../db";
import type { AgentResult } from "../run-three-agents";

const results: AgentResult[] = [
  {
    department: "Market Radar",
    title: "Test Market Analysis",
    hook: "Test market opportunity",
    content: "Simulated market analysis for transaction testing.",
    riskNotes: "Test content only.",
    model: "test-model",
  },
  {
    department: "Content Engine",
    title: "Test Educational Post",
    hook: "Test educational hook",
    content: "Simulated social media post for transaction testing.",
    riskNotes: "Test content only.",
    model: "test-model",
  },
  {
    department: "Creative Studio",
    title: "Test Video Storyboard",
    hook: "Test creative hook",
    content: "Simulated 15-second storyboard for transaction testing.",
    riskNotes: "Test content only.",
    model: "test-model",
  },
];

async function main() {
  try {
    console.log("TEST: Reject nonexistent scheduled run");

    // No database run should have this ID.
    await saveScheduledRunDrafts(2147483647, results);

    throw new Error("TEST FAILED: Invalid run accepted");
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Run is not active"
    ) {
      console.log("PASS: Invalid run rejected");
      console.log("ALL TRANSACTION GUARD TESTS PASSED");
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
