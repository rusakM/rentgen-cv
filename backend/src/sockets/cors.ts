import type { SocketCorsCallback } from '../models/sockets.js';

function validateSocketOrigin(allowedOrigins: readonly string[], requestOrigin: string | undefined, callback: SocketCorsCallback): void {
  if (!requestOrigin || allowedOrigins.includes(requestOrigin)) {
    callback(null, true);
    return;
  }

  callback(new Error('Origin not allowed by CORS'));
}

/** Builds Socket.io CORS configuration enforcing the `ALLOWED_ORIGINS` whitelist. */
export function createSocketCorsOptions(allowedOrigins: readonly string[]) {
  return {
    origin: (requestOrigin: string | undefined, callback: SocketCorsCallback): void => validateSocketOrigin(allowedOrigins, requestOrigin, callback),
    credentials: true,
  };
}
