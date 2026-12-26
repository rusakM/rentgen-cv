import express, { Router } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import setupPaymentsRouting from '../../../controllers/paymentsController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';
import type { StripePaymentService } from '../../../models/payments.js';

function createPaymentsTestApp(overrides: Partial<StripePaymentService> = {}) {
  const paymentService: StripePaymentService = {
    createCheckout: vi.fn().mockResolvedValue({
      checkoutUrl: 'https://checkout.stripe.com/pay/cs_test_123',
    }),
    verifyCheckoutSessionPaid: vi.fn(),
    processWebhook: vi.fn(),
    ...overrides,
  };

  const app = express();
  app.use(express.json());
  const router = Router();
  setupPaymentsRouting(router, { paymentService });
  app.use('/api/v1', router);
  app.use(errorHandler);

  return { app, paymentService };
}

describe('paymentsController POST /api/v1/payments/checkout', () => {
  it('returns 200 { checkoutUrl } for a valid UUID v4 reportId', async () => {
    const reportId = '11111111-1111-4111-8111-111111111111';
    const { app, paymentService } = createPaymentsTestApp();

    const response = await request(app)
      .post('/api/v1/payments/checkout')
      .send({ reportId });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      checkoutUrl: 'https://checkout.stripe.com/pay/cs_test_123',
    });
    expect(paymentService.createCheckout).toHaveBeenCalledWith(reportId);
  });

  it('returns 400 VALIDATION_ERROR for missing or non-UUID reportId', async () => {
    const { app, paymentService } = createPaymentsTestApp();

    const response = await request(app)
      .post('/api/v1/payments/checkout')
      .send({ reportId: 'not-a-uuid' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(paymentService.createCheckout).not.toHaveBeenCalled();
  });

  it('propagates domain errors such as 404 REPORT_NOT_FOUND and 409 ALREADY_PAID', async () => {
    const notFoundApp = createPaymentsTestApp({
      createCheckout: vi
        .fn()
        .mockRejectedValue(new AppError('REPORT_NOT_FOUND', 404, 'Report session not found')),
    });

    const notFoundRes = await request(notFoundApp.app)
      .post('/api/v1/payments/checkout')
      .send({ reportId: '11111111-1111-4111-8111-111111111111' });

    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.code).toBe('REPORT_NOT_FOUND');

    const alreadyPaidApp = createPaymentsTestApp({
      createCheckout: vi
        .fn()
        .mockRejectedValue(new AppError('ALREADY_PAID', 409, 'Report already paid')),
    });

    const paidRes = await request(alreadyPaidApp.app)
      .post('/api/v1/payments/checkout')
      .send({ reportId: '11111111-1111-4111-8111-111111111111' });

    expect(paidRes.status).toBe(409);
    expect(paidRes.body.code).toBe('ALREADY_PAID');
  });
});
