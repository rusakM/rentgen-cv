import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import { HttpStatus, SecurityHeader } from '../core/enums.js';
import { noStoreHeaders } from '../middlewares/securityHeaders.js';
import { API_ROUTES } from '../routes.js';
import { getDefaultStripePaymentService } from '../services/stripePaymentService.js';

const rawJsonMiddleware = express.raw({ type: 'application/json' });

function rawStripeBody(req: Request, res: Response, next: NextFunction): void {
  rawJsonMiddleware(req, res, next);
}

/** Handles `POST /api/v1/payments/webhook` using untouched raw JSON buffer and Stripe HMAC signature. */
export async function handleStripeWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
  const signature = req.header(SecurityHeader.STRIPE_SIGNATURE) ?? '';
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);

  try {
    const result = await getDefaultStripePaymentService().processWebhook(rawBody, signature);
    res.status(HttpStatus.OK).json(result);
  } catch (error) {
    next(error);
  }
}

/** Registers raw-body webhook endpoints onto the dedicated pre-JSON router. */
export default function setupRouting(router: Router): void {
  router.post(API_ROUTES.payments.webhook, noStoreHeaders, rawStripeBody, handleStripeWebhook);
}
