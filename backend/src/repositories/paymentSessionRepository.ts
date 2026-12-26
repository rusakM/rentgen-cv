import { PaymentStatus } from '@shared/enums';
import { ClaimEmailSendResult } from '../core/enums.js';
import type { DbQueryExecutor, DbRow } from '../db/types.js';

export { ClaimEmailSendResult };

/** Anonymous payment/unlock lifecycle state persisted without any PII. */
export interface PaymentSessionRecord {
  reportId: string;
  status: PaymentStatus;
  stripeSessionId: string | null;
  pdfExportedCount: number;
  emailSent: boolean;
  createdAt: Date;
  paidAt: Date | null;
}

/** Data access contract for `payment_sessions` lifecycle operations. */
export interface PaymentSessionRepository {
  create(reportId: string): Promise<PaymentSessionRecord>;
  findById(reportId: string): Promise<PaymentSessionRecord | null>;
  markPending(reportId: string, stripeSessionId: string): Promise<PaymentSessionRecord | null>;
  markPaidIdempotent(reportId: string): Promise<PaymentSessionRecord | null>;
  incrementPdfCount(reportId: string, maxExports?: number): Promise<boolean>;
  claimEmailSend(reportId: string): Promise<ClaimEmailSendResult>;
  rollbackEmailSend(reportId: string): Promise<void>;
}

const SESSION_COLUMNS = 'report_id, status, stripe_session_id, pdf_exported_count, email_sent, created_at, paid_at';
export const DEFAULT_MAX_PDF_EXPORTS = 10;

function isPaymentStatus(value: unknown): value is PaymentStatus {
  return Object.values(PaymentStatus).includes(value as PaymentStatus);
}

function toDate(value: unknown, fieldName: string): Date {
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  throw new Error(`Invalid timestamp column "${fieldName}" in payment_sessions row`);
}

function toNullableDate(value: unknown, fieldName: string): Date | null {
  if (value === null || value === undefined) {
    return null;
  }
  return toDate(value, fieldName);
}

function mapRow(row: DbRow): PaymentSessionRecord {
  if (
    typeof row.report_id !== 'string' ||
    !isPaymentStatus(row.status) ||
    (row.stripe_session_id !== null && typeof row.stripe_session_id !== 'string') ||
    typeof row.pdf_exported_count !== 'number' ||
    typeof row.email_sent !== 'boolean'
  ) {
    throw new Error('Unexpected payment_sessions row shape');
  }

  return {
    reportId: row.report_id,
    status: row.status,
    stripeSessionId: row.stripe_session_id,
    pdfExportedCount: row.pdf_exported_count,
    emailSent: row.email_sent,
    createdAt: toDate(row.created_at, 'created_at'),
    paidAt: toNullableDate(row.paid_at, 'paid_at'),
  };
}

function mapOptionalRow(rows: readonly DbRow[]): PaymentSessionRecord | null {
  const firstRow = rows[0];
  return firstRow ? mapRow(firstRow) : null;
}

async function createSession(db: DbQueryExecutor, reportId: string): Promise<PaymentSessionRecord> {
  const result = await db.query(`INSERT INTO payment_sessions (report_id) VALUES ($1) RETURNING ${SESSION_COLUMNS}`, [reportId]);
  const created = mapOptionalRow(result.rows);
  if (!created) {
    throw new Error('Failed to create payment session');
  }
  return created;
}

async function findSessionById(db: DbQueryExecutor, reportId: string): Promise<PaymentSessionRecord | null> {
  const result = await db.query(`SELECT ${SESSION_COLUMNS} FROM payment_sessions WHERE report_id = $1`, [reportId]);
  return mapOptionalRow(result.rows);
}

async function markSessionPending(db: DbQueryExecutor, reportId: string, stripeSessionId: string): Promise<PaymentSessionRecord | null> {
  const result = await db.query(
    `UPDATE payment_sessions SET status = '${PaymentStatus.PENDING}', stripe_session_id = $2 WHERE report_id = $1 AND status IN ('${PaymentStatus.UNPAID}', '${PaymentStatus.PENDING}') RETURNING ${SESSION_COLUMNS}`,
    [reportId, stripeSessionId],
  );
  return mapOptionalRow(result.rows);
}

async function markSessionPaidIdempotent(db: DbQueryExecutor, reportId: string): Promise<PaymentSessionRecord | null> {
  const result = await db.query(
    `UPDATE payment_sessions SET status = '${PaymentStatus.PAID}', paid_at = COALESCE(paid_at, NOW()) WHERE report_id = $1 RETURNING ${SESSION_COLUMNS}`,
    [reportId],
  );
  return mapOptionalRow(result.rows);
}

async function incrementSessionPdfCount(db: DbQueryExecutor, reportId: string, maxExports: number): Promise<boolean> {
  if (!Number.isInteger(maxExports) || maxExports <= 0) {
    return false;
  }

  const result = await db.query(
    `UPDATE payment_sessions SET pdf_exported_count = pdf_exported_count + 1 WHERE report_id = $1 AND status = '${PaymentStatus.PAID}' AND pdf_exported_count < $2 RETURNING pdf_exported_count`,
    [reportId, maxExports],
  );
  return result.rows.length > 0;
}

async function claimSessionEmailSend(db: DbQueryExecutor, reportId: string): Promise<ClaimEmailSendResult> {
  const claimed = await db.query(
    `UPDATE payment_sessions SET email_sent = TRUE WHERE report_id = $1 AND status = '${PaymentStatus.PAID}' AND email_sent = FALSE RETURNING report_id`,
    [reportId],
  );
  if (claimed.rows.length > 0) {
    return ClaimEmailSendResult.CLAIMED;
  }

  const existing = await db.query('SELECT status FROM payment_sessions WHERE report_id = $1', [reportId]);
  const row = existing.rows[0];
  if (!row) {
    return ClaimEmailSendResult.NOT_FOUND;
  }

  return row.status !== PaymentStatus.PAID ? ClaimEmailSendResult.NOT_PAID : ClaimEmailSendResult.ALREADY_SENT;
}

async function rollbackSessionEmailSend(db: DbQueryExecutor, reportId: string): Promise<void> {
  await db.query('UPDATE payment_sessions SET email_sent = FALSE WHERE report_id = $1 AND email_sent = TRUE', [reportId]);
}

/** Creates a PostgreSQL-backed `PaymentSessionRepository` using the supplied query executor. */
export function createPaymentSessionRepository(db: DbQueryExecutor): PaymentSessionRepository {
  return {
    create: (reportId: string): Promise<PaymentSessionRecord> => createSession(db, reportId),
    findById: (reportId: string): Promise<PaymentSessionRecord | null> => findSessionById(db, reportId),
    markPending: (reportId: string, stripeSessionId: string): Promise<PaymentSessionRecord | null> => markSessionPending(db, reportId, stripeSessionId),
    markPaidIdempotent: (reportId: string): Promise<PaymentSessionRecord | null> => markSessionPaidIdempotent(db, reportId),
    incrementPdfCount: (reportId: string, maxExports: number = DEFAULT_MAX_PDF_EXPORTS): Promise<boolean> => incrementSessionPdfCount(db, reportId, maxExports),
    claimEmailSend: (reportId: string): Promise<ClaimEmailSendResult> => claimSessionEmailSend(db, reportId),
    rollbackEmailSend: (reportId: string): Promise<void> => rollbackSessionEmailSend(db, reportId),
  };
}
