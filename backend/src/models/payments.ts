import type { PaymentSessionRepository } from '../repositories/paymentSessionRepository.js';

/** Parameters passed when creating a Stripe Checkout Session for a report. */
export interface CreateCheckoutSessionParams {
  reportId: string;
  successUrl: string;
  cancelUrl: string;
}

/** Normalized subset of a Stripe Checkout Session used by domain logic. */
export interface StripeCheckoutSessionResult {
  id: string;
  url: string | null;
  paymentStatus: string;
  reportId?: string;
}

/** Normalized verified Stripe webhook event payload. */
export interface StripeWebhookEventResult {
  type: string;
  reportId?: string;
  paymentStatus?: string;
}

/** Thin wrapper over Stripe SDK operations needed by checkout, webhook, and unlock fallback. */
export interface StripeClientAdapter {
  createCheckoutSession(params: CreateCheckoutSessionParams): Promise<StripeCheckoutSessionResult>;
  retrieveCheckoutSession(sessionId: string): Promise<StripeCheckoutSessionResult>;
  constructWebhookEvent(rawBody: Buffer, signature: string): StripeWebhookEventResult;
}

/** Business service orchestrating Stripe Checkout creation and idempotent webhook processing. */
export interface StripePaymentService {
  createCheckout(reportId: string): Promise<{ checkoutUrl: string }>;
  verifyCheckoutSessionPaid(sessionId: string): Promise<boolean>;
  processWebhook(rawBody: Buffer, signature: string): Promise<{ received: true }>;
}

/** Dependencies required to construct `StripePaymentService`. */
export interface StripePaymentServiceDeps {
  stripeClient: StripeClientAdapter;
  paymentSessionRepo: PaymentSessionRepository;
  frontendUrl?: string;
}

/** Optional overrides for `paymentsController.setupRouting`. */
export interface PaymentsControllerDeps {
  paymentService: StripePaymentService;
}

/** Optional overrides for `webhookController.setupRouting`. */
export interface WebhookControllerDeps {
  paymentService: StripePaymentService;
}
