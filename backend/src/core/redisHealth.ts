import net from 'node:net';
import { Redis } from './env.js';

/** Performs a lightweight TCP RESP `PING` check against the configured Redis server. */
export function pingRedisUrl(
  redisUrl: string = Redis.REDIS_URL,
  timeoutMs = 2000,
): Promise<boolean> {
  if (!redisUrl) {
    return Promise.resolve(false);
  }

  let parsed: URL;
  try {
    parsed = new URL(redisUrl);
  } catch {
    return Promise.resolve(false);
  }

  const host = parsed.hostname;
  const port = parsed.port ? Number(parsed.port) : 6379;
  if (!host || !Number.isInteger(port) || port <= 0) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean, socket: net.Socket): void => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(ok);
      }
    };

    const socket = net.createConnection({ host, port });
    socket.setTimeout(timeoutMs);

    socket.once('connect', () => {
      const command = parsed.password ? `AUTH ${parsed.password}\r\nPING\r\n` : 'PING\r\n';
      socket.write(command);
    });

    socket.on('data', (chunk) => {
      if (chunk.toString('utf8').includes('+PONG')) {
        finish(true, socket);
      }
    });

    socket.once('timeout', () => finish(false, socket));
    socket.once('error', () => finish(false, socket));
    socket.once('end', () => finish(false, socket));
  });
}
