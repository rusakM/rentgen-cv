import http from 'node:http';
import { createApp } from './app.js';
import { App } from './core/env.js';
import { closeRedisClient } from './core/redisClient.js';
import { closePgPool } from './db/healthCheck.js';
import { initSockets } from './sockets/index.js';

export const APP_NAME = 'RentgenCV';

function logServerStarted(): void {
  console.log(`${APP_NAME} backend listening on port ${App.PORT}`);
}

function closeDatastores(): void {
  void Promise.all([closePgPool(), closeRedisClient()]);
}

function handleShutdown(server: http.Server): void {
  server.close(closeDatastores);
}

function startServer(): void {
  const app = createApp();
  const server = http.createServer(app);
  initSockets(server);

  server.listen(App.PORT, logServerStarted);
  process.once('SIGINT', () => handleShutdown(server));
  process.once('SIGTERM', () => handleShutdown(server));
}

if (require.main === module) {
  startServer();
}
