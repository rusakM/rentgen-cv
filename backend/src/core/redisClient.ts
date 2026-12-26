import { Redis as IoRedis } from 'ioredis';
import { Redis as RedisEnv } from './env.js';

let sharedRedisClient: IoRedis | null = null;

function logRedisError(error: Error): void {
  console.error(`Redis client error: ${error.message}`);
}

/** Creates a configured `ioredis` client with safe error logging to prevent unhandled crashes. */
export function createRedisClient(redisUrl: string = RedisEnv.REDIS_URL): IoRedis {
  if (!redisUrl) {
    throw new Error('REDIS_URL environment variable is required');
  }

  const client = new IoRedis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });
  client.on('error', logRedisError);
  return client;
}

/** Lazily initializes and returns the shared application Redis client. */
export function getRedisClient(): IoRedis {
  if (!sharedRedisClient) {
    sharedRedisClient = createRedisClient();
  }

  return sharedRedisClient;
}

/** Cleanly closes the shared Redis client during graceful server shutdown. */
export async function closeRedisClient(): Promise<void> {
  if (sharedRedisClient) {
    const clientToClose = sharedRedisClient;
    sharedRedisClient = null;
    await clientToClose.quit();
  }
}
