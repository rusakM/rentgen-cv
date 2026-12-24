import net from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { pingRedisUrl } from '../../../core/redisHealth.js';

const servers: net.Server[] = [];
const sockets = new Set<net.Socket>();

function trackServer(server: net.Server): net.Server {
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
  });
  servers.push(server);
  return server;
}

afterEach(async () => {
  for (const socket of sockets) {
    socket.destroy();
  }
  sockets.clear();

  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
        }),
    ),
  );
});

describe('pingRedisUrl', () => {
  it('returns false for empty or malformed Redis URLs', async () => {
    expect(await pingRedisUrl('')).toBe(false);
    expect(await pingRedisUrl('not-a-valid-url')).toBe(false);
  });

  it('returns true when TCP RESP server replies with +PONG', async () => {
    const server = trackServer(
      net.createServer((socket) => {
        socket.on('data', (chunk) => {
          if (chunk.toString('utf8').includes('PING')) {
            socket.write('+PONG\r\n');
          }
        });
      }),
    );

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address !== null ? address.port : 0;

    expect(await pingRedisUrl(`redis://127.0.0.1:${port}`)).toBe(true);
  });

  it('returns false when Redis server times out without answering', async () => {
    const server = trackServer(
      net.createServer(() => {
        // Intentionally ignore PING to verify timeout handling.
      }),
    );

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address !== null ? address.port : 0;

    expect(await pingRedisUrl(`redis://127.0.0.1:${port}`, 100)).toBe(false);
  });
});
