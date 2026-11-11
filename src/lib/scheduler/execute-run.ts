
import { claimScheduledRun } from "./claim-run";
import { failScheduledRun } from "./finish-run";
import { saveScheduledRunDrafts } from "./save-run-drafts";
import {
  AgentWorkflowError,
  runThreeAgents,
} from "@/lib/run-three-agents";

export type ExecuteScheduledRunResult = {
  success: boolean;
  claimed: boolean;
  runId: number | null;
  completedDepartments: number;
  savedDraftCount: number;
  status: "Completed" | "Failed" | "AlreadyExists";
};

export async function executeScheduledRun(
  runKey: string,
  jobName: string,
  scheduledFor: Date,
  scenario: string
): Promise<ExecuteScheduledRunResult> {
  // Fail closed until a separate authorized trigger
  // is implemented and explicitly enabled.
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false" ||
    process.env.SCHEDULER_EXECUTION_ENABLED !== "true"
  ) {
    throw new Error("Scheduler execution is disabled");
  }

  if (
    typeof scenario !== "string" ||
    !scenario.trim() ||
    scenario.length > 1200
  ) {
    throw new Error("Invalid scheduler scenario");
  }

  const claim = await claimScheduledRun(
    runKey,
    jobName,
    scheduledFor
  );

  if (!claim.claimed || claim.runId === null) {
    return {
      success: false,
      claimed: false,
      runId: null,
      completedDepartments: 0,
      savedDraftCount: 0,
      status: "AlreadyExists",
    };
  }

  const runId = claim.runId;
  let completedDepartments = 0;

  try {
    const results = await runThreeAgents(scenario);
    completedDepartments = results.length;

    const saved = await saveScheduledRunDrafts(
      runId,
      results
    );

    return {
      success: true,
      claimed: true,
      runId,
      completedDepartments,
      savedDraftCount: saved.length,
      status: "Completed",
    };
  } catch (error) {
    if (error instanceof AgentWorkflowError) {
      completedDepartments = error.results.length;
    }

    // A fixed message avoids saving provider responses,
    // request details or credentials in the run record.
    const markedFailed = await failScheduledRun(
      runId,
      "Scheduled workflow failed; manual investigation required",
      completedDepartments
    );

    if (!markedFailed) {
      throw new Error(
        "Unable to record scheduler failure; inspect run manually"
      );
    }

    return {
      success: false,
      claimed: true,
      runId,
      completedDepartments,
      savedDraftCount: 0,
      status: "Failed",
    };
  }
}
