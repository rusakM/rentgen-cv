import { describe, expect, it, vi } from 'vitest';
import type { DbQueryExecutor } from '../../../db/types.js';
import { createPaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';

describe('PaymentSessionRepository.markPending', () => {
  it('updates status to PENDING with stripe_session_id without downgrading PAID sessions', async () => {
    const createdAt = new Date('2026-01-10T12:00:00.000Z');
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [
        {
          report_id: '33333333-3333-4333-8333-333333333333',
          status: 'PENDING',
          stripe_session_id: 'cs_test_pending',
          pdf_exported_count: 0,
          email_sent: false,
          created_at: createdAt,
          paid_at: null,
        },
      ],
      rowCount: 1,
    });

    const repo = createPaymentSessionRepository({ query });
    const session = await repo.markPending('33333333-3333-4333-8333-333333333333', 'cs_test_pending');

    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] ?? [];
    expect(sql).toMatch(/UPDATE payment_sessions/i);
    expect(sql).toMatch(/SET status = 'PENDING',\s*stripe_session_id = \$2/i);
    expect(sql).toMatch(/status IN \('UNPAID', 'PENDING'\)/i);
    expect(params).toEqual(['33333333-3333-4333-8333-333333333333', 'cs_test_pending']);
    expect(session?.status).toBe('PENDING');
    expect(session?.stripeSessionId).toBe('cs_test_pending');
  });

  it('returns null when the session is missing or already PAID', async () => {
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [],
      rowCount: 0,
    });

    const repo = createPaymentSessionRepository({ query });
    const session = await repo.markPending('33333333-3333-4333-8333-333333333333', 'cs_test_pending');

    expect(session).toBeNull();
  });
});
