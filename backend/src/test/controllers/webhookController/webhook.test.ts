import { ErrorCode } from '@shared/enums';
import express, { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import { AppError } from '../../../core/errors.js';

const { processWebhookMock } = vi.hoisted(() => ({
  processWebhookMock: vi.fn(),
}));

vi.mock('../../../services/stripePaymentService.js', () => ({
  getDefaultStripePaymentService: () => ({
    createCheckout: vi.fn(),
    verifyCheckoutSessionPaid: vi.fn(),
    processWebhook: processWebhookMock,
  }),
}));

import setupWebhookRouting from '../../../controllers/webhookController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';

function createWebhookApp() {
  const app = express();
  const webhookRouter = Router();
  setupWebhookRouting(webhookRouter);

  app.use('/api/v1', webhookRouter);
  app.use(express.json({ limit: '1mb' }));
  app.use(errorHandler);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('webhookController POST /api/v1/payments/webhook', () => {
  it('passes untouched raw Buffer payload to paymentService even when express.json() is mounted after it', async () => {
    processWebhookMock.mockImplementationOnce(async (rawBody: Buffer, sig: string) => {
      expect(Buffer.isBuffer(rawBody)).toBe(true);
      expect(rawBody.toString('utf8')).toBe('{"type":"checkout.session.completed"}');
      expect(sig).toBe('t=123,v1=abc');
      return { received: true as const };
    });

    const response = await request(createWebhookApp())
      .post('/api/v1/payments/webhook')
      .set('stripe-signature', 't=123,v1=abc')
      .set('Content-Type', 'application/json')
      .send('{"type":"checkout.session.completed"}');

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.body).toEqual({ received: true });
    expect(processWebhookMock).toHaveBeenCalledTimes(1);
  });

  it('returns 400 INVALID_WEBHOOK_SIGNATURE when signature verification fails', async () => {
    processWebhookMock.mockRejectedValueOnce(new AppError(ErrorCode.INVALID_WEBHOOK_SIGNATURE, HttpStatus.BAD_REQUEST, 'Invalid signature'));

    const response = await request(createWebhookApp())
      .post('/api/v1/payments/webhook')
      .set('stripe-signature', 'bad-signature')
      .set('Content-Type', 'application/json')
      .send('{"type":"checkout.session.completed"}');

    expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    expect(response.body.code).toBe(ErrorCode.INVALID_WEBHOOK_SIGNATURE);
  });
});
