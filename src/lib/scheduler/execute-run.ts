import { claimScheduledRun } from "./claim-run";
import { saveScheduledRunDrafts } from "./save-run-drafts";
import { runEightAgents, EightAgentWorkflowError } from "@/lib/run-eight-agents";

export type ExecuteScheduledRunResult = {
  success: boolean;
  claimed: boolean;
  runId: number | null;
  completedDepartments: number;
  savedDraftCount: number;
  status: "Completed" | "Failed" | "AlreadyExists";
  errorDetails?: string;
};

export async function executeScheduledRun(
  runKey: string,
  jobName: string,
  scheduledFor: Date,
  scenario: string
): Promise<ExecuteScheduledRunResult> {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false" ||
    process.env.SCHEDULER_EXECUTION_ENABLED !== "true"
  ) {
    throw new Error("Scheduler execution is disabled");
  }

  if (typeof scenario !== "string" || !scenario.trim() || scenario.length > 1200) {
    throw new Error("Invalid scheduler scenario");
  }

  const claim = await claimScheduledRun(runKey, jobName, scheduledFor);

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

  try {
    const agentResults = await runEightAgents(scenario);
    const savedDrafts = await saveScheduledRunDrafts(runId, agentResults);

    return {
      success: true,
      claimed: true,
      runId,
      completedDepartments: agentResults.length,
      savedDraftCount: savedDrafts.length,
      status: "Completed",
    };

  } catch (error: any) {
    console.error(`[EXECUTE SCHEDULED RUN FAILED] RunId ${runId}:`, error?.message || error);

    return {
      success: false,
      claimed: true,
      runId,
      completedDepartments: error instanceof EightAgentWorkflowError ? error.results.length : 0,
      savedDraftCount: 0,
      status: "Failed",
      errorDetails: error?.message || String(error),
    };
  }
}
