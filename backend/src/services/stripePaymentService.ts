import { ErrorCode, PaymentStatus } from '@shared/enums';
import StripeSdk from 'stripe';
import { App, Stripe as StripeEnv } from '../core/env.js';
import { HttpStatus, StripePaymentStatus, StripeWebhookEventType } from '../core/enums.js';
import { AppError } from '../core/errors.js';
import { getSharedPgPool } from '../db/healthCheck.js';
import type { CreateCheckoutSessionParams, StripeCheckoutSessionResult, StripeClientAdapter, StripePaymentService, StripePaymentServiceDeps, StripeWebhookEventResult } from '../models/payments.js';
import { createPaymentSessionRepository } from '../repositories/paymentSessionRepository.js';

const REPORT_PRICE_GROSZ = 1200;
const PAYMENT_CURRENCY = 'pln';
const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HANDLED_WEBHOOK_EVENTS = new Set<string>([
  StripeWebhookEventType.CHECKOUT_SESSION_COMPLETED,
  StripeWebhookEventType.CHECKOUT_SESSION_ASYNC_PAYMENT_SUCCEEDED,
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

function requireStripeClient(stripe: StripeSdk | null): StripeSdk {
  if (!stripe) {
    throw new AppError(ErrorCode.STRIPE_ERROR, HttpStatus.BAD_GATEWAY, 'Stripe secret key is not configured');
  }
  return stripe;
}

async function createSdkCheckoutSession(stripe: StripeSdk | null, params: CreateCheckoutSessionParams): Promise<StripeCheckoutSessionResult> {
  const session = await requireStripeClient(stripe).checkout.sessions.create({
    mode: 'payment',
    allowed_payment_method_types: ['blik', 'card'],
    line_items: [
      {
        price_data: {
          currency: PAYMENT_CURRENCY,
          unit_amount: REPORT_PRICE_GROSZ,
          product_data: { name: 'RentgenCV — Pełny Raport ATS' },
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
}

async function retrieveSdkCheckoutSession(stripe: StripeSdk | null, sessionId: string): Promise<StripeCheckoutSessionResult> {
  const session = await requireStripeClient(stripe).checkout.sessions.retrieve(sessionId);
  return mapSessionResult(session);
}

function constructSdkWebhookEvent(stripe: StripeSdk | null, webhookSecret: string, rawBody: Buffer, signature: string): StripeWebhookEventResult {
  if (!webhookSecret) {
    throw new Error('Stripe webhook secret is not configured');
  }

  const event = requireStripeClient(stripe).webhooks.constructEvent(rawBody, signature, webhookSecret);
  if (!HANDLED_WEBHOOK_EVENTS.has(event.type)) {
    return { type: event.type };
  }

  const session = event.data.object as StripeSdk.Checkout.Session;
  return {
    type: event.type,
    reportId: session.metadata?.reportId ?? session.client_reference_id ?? undefined,
    paymentStatus: session.payment_status,
  };
}

/** Creates the production Stripe SDK adapter using configured environment secrets. */
export function createStripeClientAdapter(options: { secretKey?: string; webhookSecret?: string } = {}): StripeClientAdapter {
  const secretKey = options.secretKey ?? StripeEnv.SECRET_KEY;
  const webhookSecret = options.webhookSecret ?? StripeEnv.WEBHOOK_SECRET;
  const stripe = secretKey ? new StripeSdk(secretKey) : null;

  return {
    createCheckoutSession: (params: CreateCheckoutSessionParams): Promise<StripeCheckoutSessionResult> => createSdkCheckoutSession(stripe, params),
    retrieveCheckoutSession: (sessionId: string): Promise<StripeCheckoutSessionResult> => retrieveSdkCheckoutSession(stripe, sessionId),
    constructWebhookEvent: (rawBody: Buffer, signature: string): StripeWebhookEventResult => constructSdkWebhookEvent(stripe, webhookSecret, rawBody, signature),
  };
}

async function executeCreateCheckout(deps: StripePaymentServiceDeps, baseFrontendUrl: string, reportId: string): Promise<{ checkoutUrl: string }> {
  const existing = await deps.paymentSessionRepo.findById(reportId);
  if (!existing) {
    throw new AppError(ErrorCode.REPORT_NOT_FOUND, HttpStatus.NOT_FOUND, 'Report session not found');
  }
  if (existing.status === PaymentStatus.PAID) {
    throw new AppError(ErrorCode.ALREADY_PAID, HttpStatus.CONFLICT, 'Report has already been paid');
  }
  if (!baseFrontendUrl) {
    throw new AppError(ErrorCode.INTERNAL_ERROR, HttpStatus.INTERNAL_SERVER_ERROR, 'FRONTEND_URL is not configured');
  }

  let stripeSession: StripeCheckoutSessionResult;
  try {
    stripeSession = await deps.stripeClient.createCheckoutSession({
      reportId,
      successUrl: `${baseFrontendUrl}/report/${reportId}?payment=success`,
      cancelUrl: `${baseFrontendUrl}/report/${reportId}?payment=cancelled`,
    });
  } catch {
    throw new AppError(ErrorCode.STRIPE_ERROR, HttpStatus.BAD_GATEWAY, 'Failed to create Stripe Checkout session');
  }

  if (!stripeSession.url) {
    throw new AppError(ErrorCode.STRIPE_ERROR, HttpStatus.BAD_GATEWAY, 'Stripe Checkout session did not return a URL');
  }

  const updated = await deps.paymentSessionRepo.markPending(reportId, stripeSession.id);
  if (!updated) {
    const latest = await deps.paymentSessionRepo.findById(reportId);
    if (latest?.status === PaymentStatus.PAID) {
      throw new AppError(ErrorCode.ALREADY_PAID, HttpStatus.CONFLICT, 'Report has already been paid');
    }
  }

  return { checkoutUrl: stripeSession.url };
}

async function executeVerifySessionPaid(deps: StripePaymentServiceDeps, sessionId: string): Promise<boolean> {
  try {
    const session = await deps.stripeClient.retrieveCheckoutSession(sessionId);
    return session.paymentStatus === StripePaymentStatus.PAID;
  } catch {
    throw new AppError(ErrorCode.STRIPE_ERROR, HttpStatus.BAD_GATEWAY, 'Failed to verify Stripe Checkout session');
  }
}

async function executeProcessWebhook(deps: StripePaymentServiceDeps, rawBody: Buffer, signature: string): Promise<{ received: true }> {
  if (!signature || !Buffer.isBuffer(rawBody) || rawBody.length === 0) {
    throw new AppError(ErrorCode.INVALID_WEBHOOK_SIGNATURE, HttpStatus.BAD_REQUEST, 'Invalid Stripe webhook signature');
  }

  let event: StripeWebhookEventResult;
  try {
    event = deps.stripeClient.constructWebhookEvent(rawBody, signature);
  } catch {
    throw new AppError(ErrorCode.INVALID_WEBHOOK_SIGNATURE, HttpStatus.BAD_REQUEST, 'Invalid Stripe webhook signature');
  }

  if (HANDLED_WEBHOOK_EVENTS.has(event.type) && event.paymentStatus === StripePaymentStatus.PAID && event.reportId && UUID_V4_REGEX.test(event.reportId)) {
    await deps.paymentSessionRepo.markPaidIdempotent(event.reportId);
  }

  return { received: true };
}

/** Builds `StripePaymentService` handling Checkout creation, payment lookup, and webhooks. */
export function createStripePaymentService(deps: StripePaymentServiceDeps): StripePaymentService {
  const baseFrontendUrl = (deps.frontendUrl ?? App.FRONTEND_URL).replace(/\/+$/, '');

  return {
    createCheckout: (reportId: string): Promise<{ checkoutUrl: string }> => executeCreateCheckout(deps, baseFrontendUrl, reportId),
    verifyCheckoutSessionPaid: (sessionId: string): Promise<boolean> => executeVerifySessionPaid(deps, sessionId),
    processWebhook: (rawBody: Buffer, signature: string): Promise<{ received: true }> => executeProcessWebhook(deps, rawBody, signature),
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
