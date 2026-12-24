import { describe, expect, it, vi } from 'vitest';
import type { DbQueryExecutor } from '../../../db/types.js';
import { createPaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';

describe('PaymentSessionRepository.findById', () => {
  it('returns the mapped payment session when found', async () => {
    const createdAt = new Date('2026-01-10T12:00:00.000Z');
    const paidAt = new Date('2026-01-10T12:05:00.000Z');
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [
        {
          report_id: '22222222-2222-4222-8222-222222222222',
          status: 'PAID',
          stripe_session_id: 'cs_test_123',
          pdf_exported_count: 2,
          email_sent: true,
          created_at: createdAt.toISOString(),
          paid_at: paidAt.toISOString(),
        },
      ],
      rowCount: 1,
    });

    const repo = createPaymentSessionRepository({ query });
    const session = await repo.findById('22222222-2222-4222-8222-222222222222');

    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] ?? [];
    expect(sql).toMatch(/SELECT[\s\S]+FROM payment_sessions/i);
    expect(sql).toMatch(/WHERE report_id = \$1/i);
    expect(params).toEqual(['22222222-2222-4222-8222-222222222222']);
    expect(session).toEqual({
      reportId: '22222222-2222-4222-8222-222222222222',
      status: 'PAID',
      stripeSessionId: 'cs_test_123',
      pdfExportedCount: 2,
      emailSent: true,
      createdAt,
      paidAt,
    });
  });

  it('returns null when no matching payment session exists', async () => {
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [],
      rowCount: 0,
    });

    const repo = createPaymentSessionRepository({ query });
    const session = await repo.findById('22222222-2222-4222-8222-222222222222');

    expect(session).toBeNull();
  });
});
