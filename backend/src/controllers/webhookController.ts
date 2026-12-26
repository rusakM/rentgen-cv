import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import type { WebhookControllerDeps } from '../models/payments.js';
import { API_ROUTES } from '../routes.js';
import { getDefaultStripePaymentService } from '../services/stripePaymentService.js';

const STRIPE_SIGNATURE_HEADER = 'stripe-signature';
const rawJsonMiddleware = express.raw({ type: 'application/json' });

function rawStripeBody(req: Request, res: Response, next: NextFunction): void {
  rawJsonMiddleware(req, res, next);
}

/** Registers raw-body webhook endpoints mounted prior to `express.json()`. */
export default function setupRouting(
  router: Router,
  deps?: WebhookControllerDeps,
): void {
  async function handleStripeWebhook(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const signature = req.header(STRIPE_SIGNATURE_HEADER) ?? '';
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);

    try {
      const paymentService = deps?.paymentService ?? getDefaultStripePaymentService();
      const result = await paymentService.processWebhook(rawBody, signature);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  router.post(API_ROUTES.payments.webhook, rawStripeBody, handleStripeWebhook);
}
