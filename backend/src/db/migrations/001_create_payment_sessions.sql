CREATE TABLE IF NOT EXISTS payment_sessions (
    report_id UUID PRIMARY KEY,
    status VARCHAR(20) NOT NULL DEFAULT 'UNPAID', -- 'UNPAID' | 'PENDING' | 'PAID'
    stripe_session_id VARCHAR(255) UNIQUE,
    pdf_exported_count INTEGER NOT NULL DEFAULT 0,
    email_sent BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    paid_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_payment_sessions_status_created_at
    ON payment_sessions (status, created_at);
