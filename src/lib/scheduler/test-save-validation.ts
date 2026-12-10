
import { saveScheduledRunDrafts } from "./save-run-drafts";

async function main() {
  console.log("TEST 1: Reject invalid run ID");

  try {
    await saveScheduledRunDrafts(
      0,
      "00000000-0000-4000-8000-000000000001",
      []
    );

    throw new Error("Invalid run ID was accepted");
  } catch (error) {
    if (
      !(error instanceof Error) ||
      error.message !== "Invalid run ownership parameters"
    ) {
      throw error;
    }

    console.log("PASS: Invalid run ID rejected");
  }

  console.log("TEST 2: Reject incomplete agent results");

  try {
    await saveScheduledRunDrafts(
      999999,
      "00000000-0000-4000-8000-000000000001",
      []
    );

    throw new Error("Incomplete results were accepted");
  } catch (error) {
    if (
      !(error instanceof Error) ||
      error.message !== "Expected exactly eight agent results"
    ) {
      throw error;
    }

    console.log("PASS: Incomplete results rejected");
  }

  console.log("ALL VALIDATION TESTS PASSED");
}

main().catch((error) => {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;
});
