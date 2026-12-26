import { ErrorCode } from '@shared/enums';
import { describe, expect, it, vi } from 'vitest';
import { HttpStatus, StripePaymentStatus, StripeWebhookEventType } from '../../../core/enums.js';
import type { StripeClientAdapter } from '../../../models/payments.js';
import type { PaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';
import { createStripePaymentService } from '../../../services/stripePaymentService.js';

function createWebhookServiceDeps(constructMock: StripeClientAdapter['constructWebhookEvent']) {
  const stripeClient: StripeClientAdapter = {
    createCheckoutSession: vi.fn(),
    retrieveCheckoutSession: vi.fn(),
    constructWebhookEvent: constructMock,
  };

  const repo: PaymentSessionRepository = {
    create: vi.fn(),
    findById: vi.fn(),
    markPending: vi.fn(),
    markPaidIdempotent: vi.fn().mockResolvedValue(null),
    incrementPdfCount: vi.fn(),
    claimEmailSend: vi.fn(),
    rollbackEmailSend: vi.fn(),
  };

  return {
    service: createStripePaymentService({ stripeClient, paymentSessionRepo: repo, frontendUrl: 'http://localhost:3000' }),
    stripeClient,
    repo,
  };
}

describe('StripePaymentService.processWebhook', () => {
  it('throws 400 INVALID_WEBHOOK_SIGNATURE on missing header or invalid Stripe signature', async () => {
    const { service, repo } = createWebhookServiceDeps(
      vi.fn().mockImplementation(() => {
        throw new Error('Signature verification failed');
      }),
    );

    await expect(service.processWebhook(Buffer.from('{"id":"evt_1"}'), '')).rejects.toMatchObject({
      code: ErrorCode.INVALID_WEBHOOK_SIGNATURE,
      statusCode: HttpStatus.BAD_REQUEST,
    });
    await expect(service.processWebhook(Buffer.from('{"id":"evt_1"}'), 'bad-sig')).rejects.toMatchObject({
      code: ErrorCode.INVALID_WEBHOOK_SIGNATURE,
      statusCode: HttpStatus.BAD_REQUEST,
    });
    expect(repo.markPaidIdempotent).not.toHaveBeenCalled();
  });

  it('marks session PAID idempotently on checkout.session.completed and async_payment_succeeded', async () => {
    const reportId = '11111111-1111-4111-8111-111111111111';

    for (const type of [StripeWebhookEventType.CHECKOUT_SESSION_COMPLETED, StripeWebhookEventType.CHECKOUT_SESSION_ASYNC_PAYMENT_SUCCEEDED]) {
      const { service, repo } = createWebhookServiceDeps(vi.fn().mockReturnValue({ type, reportId, paymentStatus: StripePaymentStatus.PAID }));

      expect(await service.processWebhook(Buffer.from('{}'), 'valid-sig')).toEqual({ received: true });
      expect(await service.processWebhook(Buffer.from('{}'), 'valid-sig')).toEqual({ received: true });
      expect(repo.markPaidIdempotent).toHaveBeenCalledTimes(2);
      expect(repo.markPaidIdempotent).toHaveBeenCalledWith(reportId);
    }
  });

  it('acknowledges non-checkout or unpaid webhook events without marking DB as PAID', async () => {
    const { service, repo } = createWebhookServiceDeps(vi.fn().mockReturnValue({ type: 'payment_intent.created' }));
    await expect(service.processWebhook(Buffer.from('{}'), 'valid-sig')).resolves.toEqual({ received: true });
    expect(repo.markPaidIdempotent).not.toHaveBeenCalled();
  });
});
