import http from 'node:http';
import { createApp } from './app.js';
import { App } from './core/env.js';
import { closePgPool } from './db/healthCheck.js';
import { closeRedisClient } from './core/redisClient.js';
import { initSockets } from './sockets/index.js';

export const APP_NAME = 'RentgenCV';

function startServer(): void {
  const app = createApp();
  const server = http.createServer(app);
  initSockets(server);

  server.listen(App.PORT, () => {
    console.log(`${APP_NAME} backend listening on port ${App.PORT}`);
  });

  const shutdown = (): void => {
    server.close(() => {
      void Promise.all([closePgPool(), closeRedisClient()]);
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

if (require.main === module) {
  startServer();
}
