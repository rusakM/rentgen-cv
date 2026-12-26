import type { CheckoutResponse } from '@shared/types';
import type { NextFunction, Request, Response, Router } from 'express';
import { AppError } from '../core/errors.js';
import type { PaymentsControllerDeps } from '../models/payments.js';
import { API_ROUTES } from '../routes.js';
import { checkoutBodySchema } from '../schemas/paymentsSchema.js';
import { getDefaultStripePaymentService } from '../services/stripePaymentService.js';

/** Registers Stripe Checkout endpoints on the shared API router. */
export default function setupRouting(
  router: Router,
  deps?: PaymentsControllerDeps,
): void {
  async function handleCreateCheckout(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { error, value } = checkoutBodySchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    if (error || !value) {
      next(
        new AppError(
          'VALIDATION_ERROR',
          400,
          error?.details[0]?.message ?? 'Invalid checkout request',
        ),
      );
      return;
    }

    try {
      const paymentService = deps?.paymentService ?? getDefaultStripePaymentService();
      const responsePayload: CheckoutResponse = await paymentService.createCheckout(value.reportId);
      res.status(200).json(responsePayload);
    } catch (err) {
      next(err);
    }
  }

  router.post(API_ROUTES.payments.checkout, handleCreateCheckout);
}
