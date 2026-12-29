-- Operator applies before starting the dedicated privacy worker.
BEGIN;
ALTER TABLE axon_security.privacy_requests
 ADD COLUMN IF NOT EXISTS automation_requested boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS delivery_email text,
 ADD COLUMN IF NOT EXISTS support_notified_at timestamptz,
 ADD COLUMN IF NOT EXISTS completion_notified_at timestamptz,
 ADD COLUMN IF NOT EXISTS last_error text,
 ADD COLUMN IF NOT EXISTS next_attempt_at timestamptz NOT NULL DEFAULT now();
-- The web route neither reads nor writes delivery_email; only the worker uses it.
COMMIT;
