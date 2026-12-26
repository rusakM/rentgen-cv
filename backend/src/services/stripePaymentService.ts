import StripeSdk from 'stripe';
import { App, Stripe as StripeEnv } from '../core/env.js';
import { AppError } from '../core/errors.js';
import { getSharedPgPool } from '../db/healthCheck.js';
import type {
  CreateCheckoutSessionParams,
  StripeCheckoutSessionResult,
  StripeClientAdapter,
  StripePaymentService,
  StripePaymentServiceDeps,
  StripeWebhookEventResult,
} from '../models/payments.js';
import { createPaymentSessionRepository } from '../repositories/paymentSessionRepository.js';

const REPORT_PRICE_GROSZ = 1200;
const PAYMENT_CURRENCY = 'pln';
const HANDLED_WEBHOOK_EVENTS = new Set([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
]);

let cachedDefaultPaymentService: StripePaymentService | null = null;

function mapSessionResult(session: StripeSdk.Checkout.Session): StripeCheckoutSessionResult {
  return {
    id: session.id,
    url: session.url,
    paymentStatus: session.payment_status,
    reportId: session.metadata?.reportId ?? session.client_reference_id ?? undefined,
  };
}

/** Creates the production Stripe SDK adapter using configured environment secrets. */
export function createStripeClientAdapter(options: {
  secretKey?: string;
  webhookSecret?: string;
} = {}): StripeClientAdapter {
  const secretKey = options.secretKey ?? StripeEnv.SECRET_KEY;
  const webhookSecret = options.webhookSecret ?? StripeEnv.WEBHOOK_SECRET;
  const stripe = secretKey ? new StripeSdk(secretKey) : null;

  function requireClient(): StripeSdk {
    if (!stripe) {
      throw new AppError('STRIPE_ERROR', 502, 'Stripe secret key is not configured');
    }
    return stripe;
  }

  return {
    async createCheckoutSession(
      params: CreateCheckoutSessionParams,
    ): Promise<StripeCheckoutSessionResult> {
      const session = await requireClient().checkout.sessions.create({
        mode: 'payment',
        allowed_payment_method_types: ['blik', 'card'],
        line_items: [
          {
            price_data: {
              currency: PAYMENT_CURRENCY,
              unit_amount: REPORT_PRICE_GROSZ,
              product_data: {
                name: 'RentgenCV — Pełny Raport ATS',
              },
            },
            quantity: 1,
          },
        ],
        metadata: { reportId: params.reportId },
        client_reference_id: params.reportId,
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
      });

      return mapSessionResult(session);
    },

    async retrieveCheckoutSession(sessionId: string): Promise<StripeCheckoutSessionResult> {
      const session = await requireClient().checkout.sessions.retrieve(sessionId);
      return mapSessionResult(session);
    },

    constructWebhookEvent(rawBody: Buffer, signature: string): StripeWebhookEventResult {
      if (!webhookSecret) {
        throw new Error('Stripe webhook secret is not configured');
      }

      const event = requireClient().webhooks.constructEvent(rawBody, signature, webhookSecret);
      if (!HANDLED_WEBHOOK_EVENTS.has(event.type)) {
        return { type: event.type };
      }

      const session = event.data.object as StripeSdk.Checkout.Session;
      return {
        type: event.type,
        reportId: session.metadata?.reportId ?? session.client_reference_id ?? undefined,
        paymentStatus: session.payment_status,
      };
    },
  };
}

/** Builds `StripePaymentService` handling Checkout creation, payment lookup, and webhooks. */
export function createStripePaymentService(deps: StripePaymentServiceDeps): StripePaymentService {
  const baseFrontendUrl = (deps.frontendUrl ?? App.FRONTEND_URL).replace(/\/+$/, '');

  return {
    async createCheckout(reportId: string): Promise<{ checkoutUrl: string }> {
      const existing = await deps.paymentSessionRepo.findById(reportId);
      if (!existing) {
        throw new AppError('REPORT_NOT_FOUND', 404, 'Report session not found');
      }
      if (existing.status === 'PAID') {
        throw new AppError('ALREADY_PAID', 409, 'Report has already been paid');
      }
      if (!baseFrontendUrl) {
        throw new AppError('INTERNAL_ERROR', 500, 'FRONTEND_URL is not configured');
      }

      let stripeSession: StripeCheckoutSessionResult;
      try {
        stripeSession = await deps.stripeClient.createCheckoutSession({
          reportId,
          successUrl: `${baseFrontendUrl}/report/${reportId}?payment=success`,
          cancelUrl: `${baseFrontendUrl}/report/${reportId}?payment=cancelled`,
        });
      } catch {
        throw new AppError('STRIPE_ERROR', 502, 'Failed to create Stripe Checkout session');
      }

      if (!stripeSession.url) {
        throw new AppError('STRIPE_ERROR', 502, 'Stripe Checkout session did not return a URL');
      }

      const updated = await deps.paymentSessionRepo.markPending(reportId, stripeSession.id);
      if (!updated) {
        const latest = await deps.paymentSessionRepo.findById(reportId);
        if (latest?.status === 'PAID') {
          throw new AppError('ALREADY_PAID', 409, 'Report has already been paid');
        }
      }

      return { checkoutUrl: stripeSession.url };
    },

    async verifyCheckoutSessionPaid(sessionId: string): Promise<boolean> {
      try {
        const session = await deps.stripeClient.retrieveCheckoutSession(sessionId);
        return session.paymentStatus === 'paid';
      } catch {
        throw new AppError('STRIPE_ERROR', 502, 'Failed to verify Stripe Checkout session');
      }
    },

    async processWebhook(rawBody: Buffer, signature: string): Promise<{ received: true }> {
      if (!signature || !Buffer.isBuffer(rawBody) || rawBody.length === 0) {
        throw new AppError('INVALID_WEBHOOK_SIGNATURE', 400, 'Invalid Stripe webhook signature');
      }

      let event: StripeWebhookEventResult;
      try {
        event = deps.stripeClient.constructWebhookEvent(rawBody, signature);
      } catch {
        throw new AppError('INVALID_WEBHOOK_SIGNATURE', 400, 'Invalid Stripe webhook signature');
      }

      if (
        HANDLED_WEBHOOK_EVENTS.has(event.type) &&
        event.paymentStatus === 'paid' &&
        event.reportId
      ) {
        await deps.paymentSessionRepo.markPaidIdempotent(event.reportId);
      }

      return { received: true };
    },
  };
}

/** Lazily constructs and shares the default Stripe payment service across controllers. */
export function getDefaultStripePaymentService(): StripePaymentService {
  if (!cachedDefaultPaymentService) {
    cachedDefaultPaymentService = createStripePaymentService({
      stripeClient: createStripeClientAdapter(),
      paymentSessionRepo: createPaymentSessionRepository(getSharedPgPool()),
    });
  }

  return cachedDefaultPaymentService;
}
