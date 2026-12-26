import { describe, expect, it, vi } from 'vitest';
import { ClaimEmailSendResult } from '../../../core/enums.js';
import type { DbQueryExecutor } from '../../../db/types.js';
import { createPaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';

describe('PaymentSessionRepository.claimEmailSend', () => {
  it('claims email_sent atomically in one query when PAID and email_sent is false', async () => {
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [{ report_id: '66666666-6666-4666-8666-666666666666' }],
      rowCount: 1,
    });

    const repo = createPaymentSessionRepository({ query });
    const result = await repo.claimEmailSend('66666666-6666-4666-8666-666666666666');

    expect(result).toBe(ClaimEmailSendResult.CLAIMED);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] ?? [];
    expect(sql).toMatch(/SET email_sent = TRUE/i);
    expect(sql).toMatch(/status = 'PAID' AND email_sent = FALSE/i);
    expect(params).toEqual(['66666666-6666-4666-8666-666666666666']);
  });

  it('returns NOT_FOUND when the report session does not exist', async () => {
    const query = vi
      .fn<DbQueryExecutor['query']>()
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({ rows: [], rowCount: 0 });

    const result = await createPaymentSessionRepository({ query }).claimEmailSend('66666666-6666-4666-8666-666666666666');
    expect(result).toBe(ClaimEmailSendResult.NOT_FOUND);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('returns NOT_PAID when the session status is not PAID', async () => {
    const query = vi
      .fn<DbQueryExecutor['query']>()
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({ rows: [{ status: 'PENDING', email_sent: false }], rowCount: 1 });

    const result = await createPaymentSessionRepository({ query }).claimEmailSend('66666666-6666-4666-8666-666666666666');
    expect(result).toBe(ClaimEmailSendResult.NOT_PAID);
  });

  it('returns ALREADY_SENT when session is PAID and email_sent is already true', async () => {
    const query = vi
      .fn<DbQueryExecutor['query']>()
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({ rows: [{ status: 'PAID', email_sent: true }], rowCount: 1 });

    const result = await createPaymentSessionRepository({ query }).claimEmailSend('66666666-6666-4666-8666-666666666666');
    expect(result).toBe(ClaimEmailSendResult.ALREADY_SENT);
  });
});
