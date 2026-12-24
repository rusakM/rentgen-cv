import { describe, expect, it, vi } from 'vitest';
import type { DbQueryExecutor } from '../../../db/types.js';
import { createPaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';

describe('PaymentSessionRepository.rollbackEmailSend', () => {
  it('resets email_sent back to FALSE for the given reportId', async () => {
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [],
      rowCount: 1,
    });

    const repo = createPaymentSessionRepository({ query });
    await repo.rollbackEmailSend('77777777-7777-4777-8777-777777777777');

    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] ?? [];
    expect(sql).toMatch(/UPDATE payment_sessions/i);
    expect(sql).toMatch(/SET email_sent = FALSE/i);
    expect(sql).toMatch(/WHERE report_id = \$1 AND email_sent = TRUE/i);
    expect(params).toEqual(['77777777-7777-4777-8777-777777777777']);
  });
});
