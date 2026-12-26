import { ErrorCode } from '@shared/enums';
import express, { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';

const { createCheckoutMock, redisStoreMock } = vi.hoisted(() => ({
  createCheckoutMock: vi.fn(),
  redisStoreMock: {
    get: vi.fn<() => Promise<string | null>>().mockResolvedValue(null),
    incr: vi.fn<() => Promise<number>>().mockResolvedValue(1),
    expire: vi.fn<() => Promise<number>>().mockResolvedValue(1),
  },
}));

vi.mock('../../../core/redisClient.js', () => ({
  getRedisClient: () => redisStoreMock,
  closeRedisClient: vi.fn(),
}));

vi.mock('../../../services/stripePaymentService.js', () => ({
  getDefaultStripePaymentService: () => ({
    createCheckout: createCheckoutMock,
    verifyCheckoutSessionPaid: vi.fn(),
    processWebhook: vi.fn(),
  }),
}));

import setupPaymentsRouting from '../../../controllers/paymentsController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';

function createPaymentsTestApp() {
  const app = express();
  app.use(express.json());
  const router = Router();
  setupPaymentsRouting(router);
  app.use('/api/v1', router);
  app.use(errorHandler);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  redisStoreMock.incr.mockResolvedValue(1);
});

describe('paymentsController POST /api/v1/payments/checkout', () => {
  it('routes through security middlewares and returns 200 { checkoutUrl } for valid UUID v4', async () => {
    const reportId = '11111111-1111-4111-8111-111111111111';
    createCheckoutMock.mockResolvedValueOnce({ checkoutUrl: 'https://checkout.stripe.com/pay/cs_test_123' });

    const response = await request(createPaymentsTestApp()).post('/api/v1/payments/checkout').send({ reportId });

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.body).toEqual({ checkoutUrl: 'https://checkout.stripe.com/pay/cs_test_123' });
    expect(createCheckoutMock).toHaveBeenCalledWith(reportId);
  });

  it('rejects requests when checkout rate limit is exceeded prior to validation/service', async () => {
    redisStoreMock.incr.mockResolvedValueOnce(21);

    const response = await request(createPaymentsTestApp())
      .post('/api/v1/payments/checkout')
      .send({ reportId: '11111111-1111-4111-8111-111111111111' });

    expect(response.status).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(response.body.code).toBe(ErrorCode.RATE_LIMIT_EXCEEDED);
    expect(createCheckoutMock).not.toHaveBeenCalled();
  });
});
