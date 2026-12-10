
import { randomUUID } from "node:crypto";
import { pool } from "@/db";

export type ClaimRunResult = {
  claimed: boolean;
  runId: number | null;
  executionToken: string | null;
  reason: "claimed" | "already_exists" | "job_busy";
};

const LEASE_MINUTES = 20;

export async function claimScheduledRun(
  runKey: string,
  jobName: string,
  scheduledFor: Date
): Promise<ClaimRunResult> {
  if (
    typeof runKey !== "string" ||
    !runKey.trim() ||
    runKey.length > 120 ||
    typeof jobName !== "string" ||
    !jobName.trim() ||
    jobName.length > 120 ||
    !(scheduledFor instanceof Date) ||
    !Number.isFinite(scheduledFor.getTime())
  ) {
    throw new Error("Invalid scheduled-run parameters");
  }

  const client = await pool.connect();

  const executionToken = randomUUID();

  try {
    await client.query("BEGIN");

    // Recover expired ownership for this job only.
    await client.query(
      `
      UPDATE public.scheduled_runs sr
      SET
        status = 'Failed',
        finished_at = CURRENT_TIMESTAMP,
        error = 'Execution lease expired'
      WHERE sr.status = 'Running'
        AND sr.lease_expires_at <= CURRENT_TIMESTAMP
        AND EXISTS (
          SELECT 1
          FROM public.job_locks jl
          WHERE jl.job_name = $1
            AND jl.run_id = sr.id
        )
      `,
      [jobName]
    );

    // Remove locks that no longer belong to an active lease.
    await client.query(
      `
      DELETE FROM public.job_locks jl
      USING public.scheduled_runs sr
      WHERE jl.job_name = $1
        AND jl.run_id = sr.id
        AND (
          sr.status <> 'Running'
          OR sr.lease_expires_at IS NULL
          OR sr.lease_expires_at <= CURRENT_TIMESTAMP
        )
      `,
      [jobName]
    );

    // Claim this unique scheduled execution.
    const inserted = await client.query<{ id: number }>(
      `
      INSERT INTO public.scheduled_runs (
        run_key,
        job_name,
        scheduled_for,
        status,
        started_at,
        execution_token,
        lease_expires_at
      )
      VALUES (
        $1,
        $2,
        $3,
        'Running',
        CURRENT_TIMESTAMP,
        $4,
        CURRENT_TIMESTAMP + ($5 * INTERVAL '1 minute')
      )
      ON CONFLICT (run_key) DO NOTHING
      RETURNING id
      `,
      [runKey, jobName, scheduledFor, executionToken, LEASE_MINUTES]
    );

    if (inserted.rows.length === 0) {
      await client.query("ROLLBACK");

      return {
        claimed: false,
        runId: null,
        executionToken: null,
        reason: "already_exists",
      };
    }

    const runId = inserted.rows[0].id;

    // Acquire the unique lock for this job.
    const lock = await client.query(
      `
      INSERT INTO public.job_locks (
        job_name,
        run_id,
        locked_at
      )
      VALUES ($1, $2, CURRENT_TIMESTAMP)
      ON CONFLICT (job_name) DO NOTHING
      RETURNING job_name
      `,
      [jobName, runId]
    );

    if (lock.rows.length === 0) {
      await client.query("ROLLBACK");

      return {
        claimed: false,
        runId: null,
        executionToken: null,
        reason: "job_busy",
      };
    }

    await client.query("COMMIT");

    return {
      claimed: true,
      runId,
      executionToken,
      reason: "claimed",
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
