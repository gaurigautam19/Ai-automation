ALTER TABLE public.scheduled_runs
ADD COLUMN IF NOT EXISTS execution_token TEXT;

ALTER TABLE public.scheduled_runs
ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMP;
