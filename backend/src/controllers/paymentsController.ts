import type { CheckoutRequest, CheckoutResponse } from '@shared/types';
import type { NextFunction, Request, Response, Router } from 'express';
import { HttpStatus } from '../core/enums.js';
import { rateLimitCheckoutGuard } from '../middlewares/rateLimitGuard.js';
import { requireJsonContentType } from '../middlewares/requireJsonContentType.js';
import { noStoreHeaders } from '../middlewares/securityHeaders.js';
import { validateCheckoutBody } from '../middlewares/validateBody.js';
import { API_ROUTES } from '../routes.js';
import { getDefaultStripePaymentService } from '../services/stripePaymentService.js';

/** Handles `POST /api/v1/payments/checkout` after rate limit and Joi body validation. */
export async function handleCreateCheckout(req: Request, res: Response, next: NextFunction): Promise<void> {
  const { reportId } = req.body as CheckoutRequest;

  try {
    const responsePayload: CheckoutResponse = await getDefaultStripePaymentService().createCheckout(reportId);
    res.status(HttpStatus.OK).json(responsePayload);
  } catch (err) {
    next(err);
  }
}

/** Registers Stripe Checkout endpoints onto the shared API router. */
export default function setupRouting(router: Router): void {
  router.post(API_ROUTES.payments.checkout, noStoreHeaders, requireJsonContentType, rateLimitCheckoutGuard, validateCheckoutBody, handleCreateCheckout);
}
