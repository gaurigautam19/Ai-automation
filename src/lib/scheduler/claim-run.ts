
import { pool } from "@/db";

export type ClaimRunResult = {
  claimed: boolean;
  runId: number | null;
  reason: "claimed" | "already_exists";
};

export async function claimScheduledRun(
  runKey: string,
  jobName: string,
  scheduledFor: Date
): Promise<ClaimRunResult> {
  if (
    !runKey.trim() ||
    !jobName.trim() ||
    !Number.isFinite(scheduledFor.getTime())
  ) {
    throw new Error("Invalid scheduled-run parameters");
  }

  const result = await pool.query<{ id: number }>(
    `
    INSERT INTO public.scheduled_runs (
      run_key,
      job_name,
      scheduled_for,
      status,
      started_at
    )
    VALUES ($1, $2, $3, 'Running', CURRENT_TIMESTAMP)
    ON CONFLICT (run_key) DO NOTHING
    RETURNING id
    `,
    [runKey, jobName, scheduledFor]
  );

  if (result.rowCount === 0) {
    return {
      claimed: false,
      runId: null,
      reason: "already_exists",
    };
  }

  return {
    claimed: true,
    runId: result.rows[0].id,
    reason: "claimed",
  };
}
