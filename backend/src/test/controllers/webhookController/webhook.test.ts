import express, { Router } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import setupWebhookRouting from '../../../controllers/webhookController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';
import type { StripePaymentService } from '../../../models/payments.js';

function createWebhookApp(processWebhookMock: StripePaymentService['processWebhook']) {
  const paymentService: StripePaymentService = {
    createCheckout: vi.fn(),
    verifyCheckoutSessionPaid: vi.fn(),
    processWebhook: processWebhookMock,
  };

  const app = express();
  const webhookRouter = Router();
  setupWebhookRouting(webhookRouter, { paymentService });

  // Mount webhookRouter strictly before express.json() just like src/app.ts.
  app.use('/api/v1', webhookRouter);
  app.use(express.json({ limit: '1mb' }));
  app.use(errorHandler);

  return { app, paymentService };
}

describe('webhookController POST /api/v1/payments/webhook', () => {
  it('passes untouched raw Buffer payload to paymentService even when express.json() is mounted after it', async () => {
    const processWebhook = vi.fn().mockImplementation(async (rawBody: Buffer, sig: string) => {
      expect(Buffer.isBuffer(rawBody)).toBe(true);
      expect(rawBody.toString('utf8')).toBe('{"type":"checkout.session.completed"}');
      expect(sig).toBe('t=123,v1=abc');
      return { received: true as const };
    });

    const { app } = createWebhookApp(processWebhook);

    const response = await request(app)
      .post('/api/v1/payments/webhook')
      .set('stripe-signature', 't=123,v1=abc')
      .set('Content-Type', 'application/json')
      .send('{"type":"checkout.session.completed"}');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ received: true });
    expect(processWebhook).toHaveBeenCalledTimes(1);
  });

  it('returns 400 INVALID_WEBHOOK_SIGNATURE when signature verification fails', async () => {
    const processWebhook = vi
      .fn()
      .mockRejectedValue(new AppError('INVALID_WEBHOOK_SIGNATURE', 400, 'Invalid Stripe signature'));

    const { app } = createWebhookApp(processWebhook);

    const response = await request(app)
      .post('/api/v1/payments/webhook')
      .set('stripe-signature', 'bad-signature')
      .set('Content-Type', 'application/json')
      .send('{"type":"checkout.session.completed"}');

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_WEBHOOK_SIGNATURE');
  });
});
