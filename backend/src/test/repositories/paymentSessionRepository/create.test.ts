import { describe, expect, it, vi } from 'vitest';
import type { DbQueryExecutor } from '../../../db/types.js';
import { createPaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';

describe('PaymentSessionRepository.create', () => {
  it('inserts a new payment session with UNPAID defaults and maps row fields to camelCase', async () => {
    const createdAt = new Date('2026-01-10T12:00:00.000Z');
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [
        {
          report_id: '11111111-1111-4111-8111-111111111111',
          status: 'UNPAID',
          stripe_session_id: null,
          pdf_exported_count: 0,
          email_sent: false,
          created_at: createdAt,
          paid_at: null,
        },
      ],
      rowCount: 1,
    });

    const repo = createPaymentSessionRepository({ query });
    const session = await repo.create('11111111-1111-4111-8111-111111111111');

    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] ?? [];
    expect(sql).toMatch(/INSERT INTO payment_sessions/i);
    expect(sql).toMatch(/RETURNING/i);
    expect(params).toEqual(['11111111-1111-4111-8111-111111111111']);
    expect(session).toEqual({
      reportId: '11111111-1111-4111-8111-111111111111',
      status: 'UNPAID',
      stripeSessionId: null,
      pdfExportedCount: 0,
      emailSent: false,
      createdAt,
      paidAt: null,
    });
  });

  it('throws when the database returns no row after insert', async () => {
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [],
      rowCount: 0,
    });

    const repo = createPaymentSessionRepository({ query });

    await expect(repo.create('11111111-1111-4111-8111-111111111111')).rejects.toThrow(
      'Failed to create payment session',
    );
  });
});
