import { describe, expect, it, vi } from 'vitest';
import type { DbQueryExecutor } from '../../../db/types.js';
import { createPaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';

describe('PaymentSessionRepository.markPaidIdempotent', () => {
  it('marks session as PAID while preserving existing paid_at on repeated calls', async () => {
    const createdAt = new Date('2026-01-10T12:00:00.000Z');
    const paidAt = new Date('2026-01-10T12:03:00.000Z');
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [
        {
          report_id: '44444444-4444-4444-8444-444444444444',
          status: 'PAID',
          stripe_session_id: 'cs_test_paid',
          pdf_exported_count: 0,
          email_sent: false,
          created_at: createdAt,
          paid_at: paidAt,
        },
      ],
      rowCount: 1,
    });

    const repo = createPaymentSessionRepository({ query });
    const session = await repo.markPaidIdempotent('44444444-4444-4444-8444-444444444444');

    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] ?? [];
    expect(sql).toMatch(/UPDATE payment_sessions/i);
    expect(sql).toMatch(/SET status = 'PAID',\s*paid_at = COALESCE\(paid_at, NOW\(\)\)/i);
    expect(params).toEqual(['44444444-4444-4444-8444-444444444444']);
    expect(session).toEqual({
      reportId: '44444444-4444-4444-8444-444444444444',
      status: 'PAID',
      stripeSessionId: 'cs_test_paid',
      pdfExportedCount: 0,
      emailSent: false,
      createdAt,
      paidAt,
    });
  });

  it('returns null when the session does not exist', async () => {
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [],
      rowCount: 0,
    });

    const repo = createPaymentSessionRepository({ query });
    const session = await repo.markPaidIdempotent('44444444-4444-4444-8444-444444444444');

    expect(session).toBeNull();
  });
});
