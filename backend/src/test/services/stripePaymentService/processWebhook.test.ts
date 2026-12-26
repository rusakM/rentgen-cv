import { describe, expect, it, vi } from 'vitest';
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

  const service = createStripePaymentService({
    stripeClient,
    paymentSessionRepo: repo,
    frontendUrl: 'http://localhost:3000',
  });

  return { service, stripeClient, repo };
}

describe('StripePaymentService.processWebhook', () => {
  it('throws 400 INVALID_WEBHOOK_SIGNATURE on missing header or invalid Stripe signature', async () => {
    const { service, repo } = createWebhookServiceDeps(
      vi.fn().mockImplementation(() => {
        throw new Error('Signature verification failed');
      }),
    );

    await expect(
      service.processWebhook(Buffer.from('{"id":"evt_1"}'), ''),
    ).rejects.toMatchObject({
      code: 'INVALID_WEBHOOK_SIGNATURE',
      statusCode: 400,
    });

    await expect(
      service.processWebhook(Buffer.from('{"id":"evt_1"}'), 'bad-sig'),
    ).rejects.toMatchObject({
      code: 'INVALID_WEBHOOK_SIGNATURE',
      statusCode: 400,
    });

    expect(repo.markPaidIdempotent).not.toHaveBeenCalled();
  });

  it('marks session PAID idempotently on checkout.session.completed and async_payment_succeeded', async () => {
    const reportId = '11111111-1111-4111-8111-111111111111';

    for (const type of ['checkout.session.completed', 'checkout.session.async_payment_succeeded']) {
      const { service, repo } = createWebhookServiceDeps(
        vi.fn().mockReturnValue({
          type,
          reportId,
          paymentStatus: 'paid',
        }),
      );

      const first = await service.processWebhook(Buffer.from('{}'), 'valid-sig');
      const duplicate = await service.processWebhook(Buffer.from('{}'), 'valid-sig');

      expect(first).toEqual({ received: true });
      expect(duplicate).toEqual({ received: true });
      expect(repo.markPaidIdempotent).toHaveBeenCalledTimes(2);
      expect(repo.markPaidIdempotent).toHaveBeenCalledWith(reportId);
    }
  });

  it('acknowledges non-checkout or unpaid webhook events without marking DB as PAID', async () => {
    const { service, repo } = createWebhookServiceDeps(
      vi.fn().mockReturnValue({
        type: 'payment_intent.created',
      }),
    );

    await expect(service.processWebhook(Buffer.from('{}'), 'valid-sig')).resolves.toEqual({
      received: true,
    });
    expect(repo.markPaidIdempotent).not.toHaveBeenCalled();
  });
});
