import http from 'node:http';
import { AnalysisStep } from '@shared/enums';
import type { AnalysisCompletedEvent, AnalysisErrorEvent, AnalysisProgressEvent } from '@shared/types';
import { io as createClient, type Socket as ClientSocket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import type { SocketInitOptions } from '../../../models/sockets.js';
import { createAnalysisProgressEmitter } from '../../../sockets/analysisProgressEmitter.js';
import { initSockets } from '../../../sockets/index.js';

const activeClients: ClientSocket[] = [];
const activeHttpServers: http.Server[] = [];

async function startTestServer(options: SocketInitOptions = { allowedOrigins: ['http://localhost:3000'], requireOrigin: false }) {
  const httpServer = http.createServer();
  activeHttpServers.push(httpServer);
  const ioServer = initSockets(httpServer, options);

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', resolve);
  });

  const address = httpServer.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return { url: `http://127.0.0.1:${port}`, ioServer };
}

function connectClient(url: string, extraHeaders?: Record<string, string>): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const client = createClient(url, { transports: ['websocket'], reconnection: false, extraHeaders });
    activeClients.push(client);
    client.once('connect', () => resolve(client));
    client.once('connect_error', (err) => reject(err));
  });
}

afterEach(async () => {
  for (const client of activeClients.splice(0)) {
    client.disconnect();
  }
  await Promise.all(
    activeHttpServers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
        }),
    ),
  );
});

describe('initSockets', () => {
  it('joins report:${reportId} on valid UUID v4 analysis:join and delivers events only to that room', async () => {
    const { url, ioServer } = await startTestServer();
    const emitter = createAnalysisProgressEmitter(ioServer);
    const targetReportId = '11111111-1111-4111-8111-111111111111';
    const otherReportId = '22222222-2222-4222-8222-222222222222';

    const targetClient = await connectClient(url);
    const otherClient = await connectClient(url);

    await Promise.all([
      new Promise<void>((resolve) => {
        targetClient.emit('analysis:join', { reportId: targetReportId }, (ack: { joined: boolean }) => {
          expect(ack.joined).toBe(true);
          resolve();
        });
      }),
      new Promise<void>((resolve) => {
        otherClient.emit('analysis:join', { reportId: otherReportId }, (ack: { joined: boolean }) => {
          expect(ack.joined).toBe(true);
          resolve();
        });
      }),
    ]);

    const receivedProgress: AnalysisProgressEvent[] = [];
    const receivedOther: AnalysisCompletedEvent[] = [];
    const receivedErrors: AnalysisErrorEvent[] = [];

    targetClient.on('analysis:progress', (payload: AnalysisProgressEvent) => receivedProgress.push(payload));
    targetClient.on('analysis:error', (payload: AnalysisErrorEvent) => receivedErrors.push(payload));
    otherClient.on('analysis:completed', (payload: AnalysisCompletedEvent) => receivedOther.push(payload));

    const eventPromise = new Promise<void>((resolve) => {
      targetClient.once('analysis:progress', () => resolve());
    });

    emitter.emitProgress({ reportId: targetReportId, step: AnalysisStep.EXTRACTING, progress: 30, message: 'Extracting PDF text' });

    await eventPromise;
    expect(receivedProgress).toEqual([{ reportId: targetReportId, step: AnalysisStep.EXTRACTING, progress: 30, message: 'Extracting PDF text' }]);
    expect(receivedOther).toEqual([]);
    expect(receivedErrors).toEqual([]);
  });

  it('enforces Origin strictly in production mode while permitting missing Origin only in dev mode', async () => {
    const devServer = await startTestServer({ allowedOrigins: ['http://localhost:3000'], requireOrigin: false });
    await expect(connectClient(devServer.url)).resolves.toBeDefined();
    await expect(connectClient(devServer.url, { Origin: 'https://evil.example.com' })).rejects.toThrow();

    const prodServer = await startTestServer({ allowedOrigins: ['https://rentgencv.pl'], requireOrigin: true });
    await expect(connectClient(prodServer.url)).rejects.toThrow();
    await expect(connectClient(prodServer.url, { Origin: 'https://rentgencv.pl' })).resolves.toBeDefined();
  });

  it('caps concurrent socket connections per IP to prevent WebSocket flood DoS', async () => {
    const { url } = await startTestServer({ allowedOrigins: ['http://localhost:3000'], requireOrigin: false, maxConnectionsPerIp: 2 });

    const c1 = await connectClient(url);
    await connectClient(url);
    await expect(connectClient(url)).rejects.toThrow();

    c1.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 30));
    await expect(connectClient(url)).resolves.toBeDefined();
  });
});
