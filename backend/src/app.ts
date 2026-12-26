import cors, { type CorsOptions } from 'cors';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import apiRouter, { webhookRouter } from './controllers/index.js';
import { App } from './core/env.js';
import { AppError } from './core/errors.js';
import { errorHandler as defaultErrorHandler } from './middlewares/errorHandler.js';
import { API_PREFIX } from './routes.js';

/** Optional overrides for testing `createApp` with custom CORS whitelists or error handlers. */
export interface AppOptions {
  allowedOrigins?: readonly string[];
  errorHandler?: ErrorRequestHandler;
}

function createCorsOptions(allowedOrigins: readonly string[]): CorsOptions {
  return {
    origin(requestOrigin, callback) {
      if (!requestOrigin || allowedOrigins.includes(requestOrigin)) {
        callback(null, true);
        return;
      }

      callback(new AppError('VALIDATION_ERROR', 403, 'Origin not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Turnstile-Token'],
  };
}

/** Creates and configures the Express application using the central controllers router. */
export function createApp(options: AppOptions = {}): Express {
  const app = express();
  const allowedOrigins = options.allowedOrigins ?? App.ALLOWED_ORIGINS;

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors(createCorsOptions(allowedOrigins)));

  app.use(API_PREFIX, webhookRouter);
  app.use(express.json({ limit: '1mb' }));

  app.use(API_PREFIX, apiRouter);
  app.use(options.errorHandler ?? defaultErrorHandler);

  return app;
}
