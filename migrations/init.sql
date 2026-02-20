CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payload JSONB NOT NULL,
    target_url TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    attempt_count INT DEFAULT 0,
    next_retry_at TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);