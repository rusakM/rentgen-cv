import { ErrorCode, PaymentStatus } from '@shared/enums';
import { describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import type { StripeClientAdapter, StripePaymentServiceDeps } from '../../../models/payments.js';
import type { PaymentSessionRecord, PaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';
import { createStripePaymentService } from '../../../services/stripePaymentService.js';

function createSessionRecord(overrides: Partial<PaymentSessionRecord> = {}): PaymentSessionRecord {
  return {
    reportId: '11111111-1111-4111-8111-111111111111',
    status: PaymentStatus.UNPAID,
    stripeSessionId: null,
    pdfExportedCount: 0,
    emailSent: false,
    createdAt: new Date('2026-12-26T10:00:00.000Z'),
    paidAt: null,
    ...overrides,
  };
}

function createDeps(overrides: { session?: PaymentSessionRecord | null; stripeUrl?: string | null; stripeThrows?: boolean } = {}): {
  deps: StripePaymentServiceDeps;
  stripeClient: StripeClientAdapter;
  repo: PaymentSessionRepository;
} {
  const stripeClient: StripeClientAdapter = {
    createCheckoutSession: overrides.stripeThrows
      ? vi.fn().mockRejectedValue(new Error('Stripe API unreachable'))
      : vi.fn().mockResolvedValue({
          id: 'cs_test_123',
          url: overrides.stripeUrl === undefined ? 'https://checkout.stripe.com/pay/cs_test_123' : overrides.stripeUrl,
          paymentStatus: 'unpaid',
          reportId: '11111111-1111-4111-8111-111111111111',
        }),
    retrieveCheckoutSession: vi.fn(),
    constructWebhookEvent: vi.fn(),
  };

  const sessionValue = overrides.session === undefined ? createSessionRecord() : overrides.session;
  const repo: PaymentSessionRepository = {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(sessionValue),
    markPending: vi.fn().mockResolvedValue(createSessionRecord({ status: PaymentStatus.PENDING, stripeSessionId: 'cs_test_123' })),
    markPaidIdempotent: vi.fn(),
    incrementPdfCount: vi.fn(),
    claimEmailSend: vi.fn(),
    rollbackEmailSend: vi.fn(),
  };

  return { stripeClient, repo, deps: { stripeClient, paymentSessionRepo: repo, frontendUrl: 'https://rentgencv.pl/' } };
}

describe('StripePaymentService.createCheckout', () => {
  it('throws 404 REPORT_NOT_FOUND when the report session does not exist', async () => {
    const { deps, stripeClient } = createDeps({ session: null });
    await expect(createStripePaymentService(deps).createCheckout('11111111-1111-4111-8111-111111111111')).rejects.toMatchObject({
      code: ErrorCode.REPORT_NOT_FOUND,
      statusCode: HttpStatus.NOT_FOUND,
    });
    expect(stripeClient.createCheckoutSession).not.toHaveBeenCalled();
  });

  it('throws 409 ALREADY_PAID when the report is already paid', async () => {
    const { deps, stripeClient } = createDeps({ session: createSessionRecord({ status: PaymentStatus.PAID, paidAt: new Date() }) });
    await expect(createStripePaymentService(deps).createCheckout('11111111-1111-4111-8111-111111111111')).rejects.toMatchObject({
      code: ErrorCode.ALREADY_PAID,
      statusCode: HttpStatus.CONFLICT,
    });
    expect(stripeClient.createCheckoutSession).not.toHaveBeenCalled();
  });

  it('creates a Stripe checkout session for UNPAID or PENDING reports and marks PENDING in DB', async () => {
    for (const status of [PaymentStatus.UNPAID, PaymentStatus.PENDING] as const) {
      const { deps, stripeClient, repo } = createDeps({
        session: createSessionRecord({ status, stripeSessionId: status === PaymentStatus.PENDING ? 'cs_old' : null }),
      });

      const result = await createStripePaymentService(deps).createCheckout('11111111-1111-4111-8111-111111111111');

      expect(result).toEqual({ checkoutUrl: 'https://checkout.stripe.com/pay/cs_test_123' });
      expect(stripeClient.createCheckoutSession).toHaveBeenCalledWith({
        reportId: '11111111-1111-4111-8111-111111111111',
        successUrl: 'https://rentgencv.pl/report/11111111-1111-4111-8111-111111111111?payment=success',
        cancelUrl: 'https://rentgencv.pl/report/11111111-1111-4111-8111-111111111111?payment=cancelled',
      });
      expect(repo.markPending).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111', 'cs_test_123');
    }
  });

  it('maps Stripe failures or missing checkout URL to 502 STRIPE_ERROR', async () => {
    const failed = createDeps({ stripeThrows: true });
    await expect(createStripePaymentService(failed.deps).createCheckout('11111111-1111-4111-8111-111111111111')).rejects.toMatchObject({
      code: ErrorCode.STRIPE_ERROR,
      statusCode: HttpStatus.BAD_GATEWAY,
    });

    const missingUrl = createDeps({ stripeUrl: null });
    await expect(createStripePaymentService(missingUrl.deps).createCheckout('11111111-1111-4111-8111-111111111111')).rejects.toMatchObject({
      code: ErrorCode.STRIPE_ERROR,
      statusCode: HttpStatus.BAD_GATEWAY,
    });
  });
});
