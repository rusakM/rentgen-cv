import type { SocketCorsCallback } from '../models/sockets.js';

function validateSocketOrigin(allowedOrigins: readonly string[], requireOrigin: boolean, requestOrigin: string | undefined, callback: SocketCorsCallback): void {
  if (!requestOrigin) {
    if (requireOrigin) {
      callback(new Error('Origin header is required'));
      return;
    }
    callback(null, true);
    return;
  }

  if (allowedOrigins.includes(requestOrigin)) {
    callback(null, true);
    return;
  }

  callback(new Error('Origin not allowed by CORS'));
}

/** Builds Socket.io CORS configuration enforcing `ALLOWED_ORIGINS` and optional required `Origin`. */
export function createSocketCorsOptions(allowedOrigins: readonly string[], requireOrigin = false) {
  return {
    origin: (requestOrigin: string | undefined, callback: SocketCorsCallback): void => validateSocketOrigin(allowedOrigins, requireOrigin, requestOrigin, callback),
    credentials: true,
  };
}
