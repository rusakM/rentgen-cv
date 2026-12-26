import { ErrorCode } from '@shared/enums';
import cors, { type CorsOptions } from 'cors';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import apiRouter, { webhookRouter } from './controllers/index.js';
import { App } from './core/env.js';
import { HttpStatus } from './core/enums.js';
import { AppError } from './core/errors.js';
import { errorHandler as defaultErrorHandler } from './middlewares/errorHandler.js';
import { API_PREFIX } from './routes.js';

/** Optional overrides for testing `createApp` with custom CORS whitelists or error handlers. */
export interface AppOptions {
  allowedOrigins?: readonly string[];
  errorHandler?: ErrorRequestHandler;
}

type CorsOriginCallback = (err: Error | null, allow?: boolean) => void;

function checkOriginAgainstWhitelist(allowedOrigins: readonly string[], requestOrigin: string | undefined, callback: CorsOriginCallback): void {
  if (!requestOrigin || allowedOrigins.includes(requestOrigin)) {
    callback(null, true);
    return;
  }

  callback(new AppError(ErrorCode.VALIDATION_ERROR, HttpStatus.FORBIDDEN, 'Origin not allowed by CORS'));
}

function createCorsOptions(allowedOrigins: readonly string[]): CorsOptions {
  return {
    origin: (requestOrigin: string | undefined, callback: CorsOriginCallback): void => checkOriginAgainstWhitelist(allowedOrigins, requestOrigin, callback),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Turnstile-Token'],
  };
}

/** Creates and configures the Express application using the central controllers routers. */
export function createApp(options: AppOptions = {}): Express {
  const app = express();
  const allowedOrigins = options.allowedOrigins ?? App.ALLOWED_ORIGINS;

  app.set('trust proxy', 1);
  app.use(helmet({ referrerPolicy: { policy: 'no-referrer' } }));
  app.use(cors(createCorsOptions(allowedOrigins)));

  app.use(API_PREFIX, webhookRouter);
  app.use(express.json({ limit: '1mb' }));

  app.use(API_PREFIX, apiRouter);
  app.use(options.errorHandler ?? defaultErrorHandler);

  return app;
}
