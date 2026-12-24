import type { HealthResponse } from '@shared/types';
import type { Request, Response, Router } from 'express';
import { pingRedisUrl } from '../core/redisHealth.js';
import { checkPostgresHealth } from '../db/healthCheck.js';
import { API_ROUTES } from '../routes.js';

/** Connectivity probes injected into the health controller. */
export interface HealthControllerDeps {
  checkPostgres: () => Promise<boolean>;
  checkRedis: () => Promise<boolean>;
}

const defaultHealthDeps: HealthControllerDeps = {
  checkPostgres: checkPostgresHealth,
  checkRedis: () => pingRedisUrl(),
};

async function probeService(check: () => Promise<boolean>): Promise<'up' | 'down'> {
  try {
    return (await check()) ? 'up' : 'down';
  } catch {
    return 'down';
  }
}

export function createGetHealthHandler(deps: HealthControllerDeps = defaultHealthDeps) {
  return async function handleGetHealth(req: Request, res: Response): Promise<void> {
    void req;
    const [postgres, redis] = await Promise.all([
      probeService(deps.checkPostgres),
      probeService(deps.checkRedis),
    ]);

    const healthy = postgres === 'up' && redis === 'up';
    const body: HealthResponse = {
      status: healthy ? 'ok' : 'degraded',
      postgres,
      redis,
    };

    res.status(healthy ? 200 : 503).json(body);
  };
}

export const getHealth = createGetHealthHandler();

/** Registers health check routes onto the provided Express router. */
export default function setupRouting(router: Router, deps?: HealthControllerDeps): void {
  const healthHandler = deps ? createGetHealthHandler(deps) : getHealth;
  router.get(API_ROUTES.health.check, healthHandler);
}
