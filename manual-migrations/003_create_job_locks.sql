CREATE TABLE IF NOT EXISTS public.job_locks (
    job_name TEXT PRIMARY KEY,

    run_id INTEGER NOT NULL
        REFERENCES public.scheduled_runs(id)
        ON DELETE CASCADE,

    locked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS job_locks_run_id_idx
ON public.job_locks (run_id);
