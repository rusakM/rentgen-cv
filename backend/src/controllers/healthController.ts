import { HealthStatus, ServiceHealthState } from '@shared/enums';
import type { HealthResponse } from '@shared/types';
import type { Request, Response, Router } from 'express';
import { HttpStatus } from '../core/enums.js';
import { pingRedisUrl } from '../core/redisHealth.js';
import { checkPostgresHealth } from '../db/healthCheck.js';
import { rateLimitHealthGuard } from '../middlewares/rateLimitGuard.js';
import { noStoreHeaders } from '../middlewares/securityHeaders.js';
import { API_ROUTES } from '../routes.js';

async function probeService(check: () => Promise<boolean>): Promise<ServiceHealthState> {
  try {
    return (await check()) ? ServiceHealthState.UP : ServiceHealthState.DOWN;
  } catch {
    return ServiceHealthState.DOWN;
  }
}

/** Handles `GET /api/v1/health` probing PostgreSQL and Redis readiness. */
export async function handleGetHealth(req: Request, res: Response): Promise<void> {
  void req;
  const [postgres, redis] = await Promise.all([probeService(checkPostgresHealth), probeService(pingRedisUrl)]);

  const healthy = postgres === ServiceHealthState.UP && redis === ServiceHealthState.UP;
  const body: HealthResponse = {
    status: healthy ? HealthStatus.OK : HealthStatus.DEGRADED,
    postgres,
    redis,
  };

  res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).json(body);
}

/** Registers health check endpoints onto the shared API router. */
export default function setupRouting(router: Router): void {
  router.get(API_ROUTES.health.check, noStoreHeaders, rateLimitHealthGuard, handleGetHealth);
}
