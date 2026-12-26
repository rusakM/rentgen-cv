import { describe, expect, it, vi } from 'vitest';
import type { DbQueryExecutor } from '../../../db/types.js';
import { createPaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';

describe('PaymentSessionRepository.incrementPdfCount', () => {
  it('atomically increments pdf_exported_count when session is PAID and under maxExports default (10)', async () => {
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [{ pdf_exported_count: 1 }],
      rowCount: 1,
    });

    const repo = createPaymentSessionRepository({ query });
    const allowed = await repo.incrementPdfCount('55555555-5555-4555-8555-555555555555');

    expect(allowed).toBe(true);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] ?? [];
    expect(sql).toMatch(/SET pdf_exported_count = pdf_exported_count \+ 1/i);
    expect(sql).toMatch(/status = 'PAID'/i);
    expect(sql).toMatch(/pdf_exported_count < \$2/i);
    expect(params).toEqual(['55555555-5555-4555-8555-555555555555', 10]);
  });

  it('returns false when report is unpaid, missing, or reached maxExports limit', async () => {
    const query = vi.fn<DbQueryExecutor['query']>().mockResolvedValue({
      rows: [],
      rowCount: 0,
    });

    const repo = createPaymentSessionRepository({ query });
    const allowed = await repo.incrementPdfCount('55555555-5555-4555-8555-555555555555', 10);

    expect(allowed).toBe(false);
  });

  it('returns false without querying when maxExports is not a positive integer', async () => {
    const query = vi.fn<DbQueryExecutor['query']>();
    const repo = createPaymentSessionRepository({ query });

    expect(await repo.incrementPdfCount('55555555-5555-4555-8555-555555555555', 0)).toBe(false);
    expect(await repo.incrementPdfCount('55555555-5555-4555-8555-555555555555', -1)).toBe(false);
    expect(query).not.toHaveBeenCalled();
  });
});
