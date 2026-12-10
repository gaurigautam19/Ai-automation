CREATE TABLE IF NOT EXISTS publishing_jobs (
    id SERIAL PRIMARY KEY,
    draft_id INTEGER NOT NULL UNIQUE REFERENCES drafts(id),
    destination TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Queued',
    scheduled_for TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    started_at TIMESTAMP,
    finished_at TIMESTAMP,
    external_id TEXT,
    error TEXT
);

CREATE INDEX IF NOT EXISTS publishing_jobs_queue_idx
ON publishing_jobs(status, scheduled_for);