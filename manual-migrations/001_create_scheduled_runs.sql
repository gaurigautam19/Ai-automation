CREATE TABLE IF NOT EXISTS public.scheduled_runs (
    id SERIAL PRIMARY KEY,

    run_key TEXT NOT NULL UNIQUE,

    job_name TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'Pending',

    scheduled_for TIMESTAMP NOT NULL,

    started_at TIMESTAMP,

    finished_at TIMESTAMP,

    completed_departments INTEGER DEFAULT 0,

    error TEXT,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);