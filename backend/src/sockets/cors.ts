import type { SocketCorsCallback } from '../models/sockets.js';

/** Builds Socket.io CORS configuration enforcing the `ALLOWED_ORIGINS` whitelist. */
export function createSocketCorsOptions(allowedOrigins: readonly string[]) {
  return {
    origin: function validateSocketOrigin(
      requestOrigin: string | undefined,
      callback: SocketCorsCallback,
    ): void {
      if (!requestOrigin || allowedOrigins.includes(requestOrigin)) {
        callback(null, true);
        return;
      }

      callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  };
}
