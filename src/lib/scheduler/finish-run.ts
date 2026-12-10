
import { pool } from "@/db";

const MAX_DEPARTMENTS = 8;

function validateParameters(
  runId: number,
  executionToken: string,
  completedDepartments: number
) {
  if (
    !Number.isSafeInteger(runId) ||
    runId <= 0 ||
    !/^[a-f0-9-]{36}$/i.test(executionToken) ||
    !Number.isSafeInteger(completedDepartments) ||
    completedDepartments < 0 ||
    completedDepartments > MAX_DEPARTMENTS
  ) {
    throw new Error("Invalid scheduled-run ownership parameters");
  }
}

export async function renewScheduledRunLease(
  runId: number,
  executionToken: string
): Promise<boolean> {
  validateParameters(runId, executionToken, 0);

  const result = await pool.query(
    `
    UPDATE public.scheduled_runs sr
    SET lease_expires_at =
      CURRENT_TIMESTAMP + INTERVAL '20 minutes'
    WHERE sr.id = $1
      AND sr.execution_token = $2
      AND sr.status = 'Running'
      AND sr.lease_expires_at > CURRENT_TIMESTAMP
      AND EXISTS (
        SELECT 1
        FROM public.job_locks jl
        WHERE jl.run_id = sr.id
          AND jl.job_name = sr.job_name
      )
    `,
    [runId, executionToken]
  );

  return result.rowCount === 1;
}

export async function completeScheduledRun(
  runId: number,
  executionToken: string,
  completedDepartments: number
): Promise<boolean> {
  validateParameters(runId, executionToken, completedDepartments);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `
      UPDATE public.scheduled_runs sr
      SET
        status = 'Completed',
        completed_departments = $3,
        finished_at = CURRENT_TIMESTAMP,
        lease_expires_at = NULL,
        error = NULL
      WHERE sr.id = $1
        AND sr.execution_token = $2
        AND sr.status = 'Running'
        AND sr.lease_expires_at > CURRENT_TIMESTAMP
        AND EXISTS (
          SELECT 1
          FROM public.job_locks jl
          WHERE jl.run_id = sr.id
            AND jl.job_name = sr.job_name
        )
      `,
      [runId, executionToken, completedDepartments]
    );

    if (result.rowCount !== 1) {
      await client.query("ROLLBACK");
      return false;
    }

    await client.query(
      `DELETE FROM public.job_locks WHERE run_id = $1 AND job_name = (
        SELECT job_name FROM public.scheduled_runs WHERE id = $1
      )`,
      [runId]
    );

    await client.query("COMMIT");
    return true;

  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function failScheduledRun(
  runId: number,
  executionToken: string,
  errorMessage: string,
  completedDepartments: number = 0
): Promise<boolean> {
  validateParameters(runId, executionToken, completedDepartments);

  const safeMessage = errorMessage.slice(0, 500);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `
      UPDATE public.scheduled_runs sr
      SET
        status = 'Failed',
        completed_departments = $4,
        finished_at = CURRENT_TIMESTAMP,
        lease_expires_at = NULL,
        error = $3
      WHERE sr.id = $1
        AND sr.execution_token = $2
        AND sr.status = 'Running'
        AND EXISTS (
          SELECT 1
          FROM public.job_locks jl
          WHERE jl.run_id = sr.id
            AND jl.job_name = sr.job_name
        )
      `,
      [runId, executionToken, safeMessage, completedDepartments]
    );

    if (result.rowCount !== 1) {
      await client.query("ROLLBACK");
      return false;
    }

    await client.query(
      `DELETE FROM public.job_locks WHERE run_id = $1 AND job_name = (
        SELECT job_name FROM public.scheduled_runs WHERE id = $1
      )`,
      [runId]
    );

    await client.query("COMMIT");
    return true;

  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
