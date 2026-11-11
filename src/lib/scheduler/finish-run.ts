
import { pool } from "@/db";

export async function completeScheduledRun(
  runId: number,
  completedDepartments: number
): Promise<boolean> {
  if (
    !Number.isSafeInteger(runId) ||
    runId <= 0 ||
    !Number.isSafeInteger(completedDepartments) ||
    completedDepartments < 0 ||
    completedDepartments > 3
  ) {
    throw new Error("Invalid scheduled-run completion parameters");
  }

  const result = await pool.query(
    `
    UPDATE public.scheduled_runs
    SET
      status = 'Completed',
      completed_departments = $2,
      finished_at = CURRENT_TIMESTAMP,
      error = NULL
    WHERE id = $1
      AND status = 'Running'
    `,
    [runId, completedDepartments]
  );

  return result.rowCount === 1;
}

export async function failScheduledRun(
  runId: number,
  errorMessage: string,
  completedDepartments: number = 0
): Promise<boolean> {
  if (
    !Number.isSafeInteger(runId) ||
    runId <= 0 ||
    !Number.isSafeInteger(completedDepartments) ||
    completedDepartments < 0 ||
    completedDepartments > 3
  ) {
    throw new Error("Invalid scheduled-run failure parameters");
  }

  // Only pass sanitized, non-sensitive error messages here.
  const safeMessage = errorMessage.slice(0, 500);

  const result = await pool.query(
    `
    UPDATE public.scheduled_runs
    SET
      status = 'Failed',
      completed_departments = $3,
      finished_at = CURRENT_TIMESTAMP,
      error = $2
    WHERE id = $1
      AND status = 'Running'
    `,
    [runId, safeMessage, completedDepartments]
  );

  return result.rowCount === 1;
}
