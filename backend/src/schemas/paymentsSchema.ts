import type { CheckoutRequest } from '@shared/types';
import Joi from 'joi';

/** Joi validation schema for `POST /api/v1/payments/checkout`. */
export const checkoutBodySchema = Joi.object<CheckoutRequest>({
  reportId: Joi.string().uuid({ version: 'uuidv4' }).required(),
});
