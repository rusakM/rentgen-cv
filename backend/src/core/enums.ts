export enum HttpStatus {
  OK = 200,
  ACCEPTED = 202,
  BAD_REQUEST = 400,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  CONFLICT = 409,
  UNSUPPORTED_MEDIA_TYPE = 415,
  UNPROCESSABLE_ENTITY = 422,
  TOO_MANY_REQUESTS = 429,
  INTERNAL_SERVER_ERROR = 500,
  BAD_GATEWAY = 502,
  SERVICE_UNAVAILABLE = 503,
  GATEWAY_TIMEOUT = 504,
}

export enum ClaimEmailSendResult {
  CLAIMED = 'CLAIMED',
  NOT_FOUND = 'NOT_FOUND',
  NOT_PAID = 'NOT_PAID',
  ALREADY_SENT = 'ALREADY_SENT',
}

export enum StripeWebhookEventType {
  CHECKOUT_SESSION_COMPLETED = 'checkout.session.completed',
  CHECKOUT_SESSION_ASYNC_PAYMENT_SUCCEEDED = 'checkout.session.async_payment_succeeded',
}

export enum StripePaymentStatus {
  PAID = 'paid',
}

export enum SecurityHeader {
  TURNSTILE_TOKEN = 'x-turnstile-token',
  STRIPE_SIGNATURE = 'stripe-signature',
}
