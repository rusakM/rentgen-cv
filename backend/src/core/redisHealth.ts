import net from 'node:net';
import { Redis } from './env.js';

interface ParsedRedisEndpoint {
  host: string;
  port: number;
  password: string;
}

interface PingAttemptState {
  settled: boolean;
  socket: net.Socket;
  resolve: (ok: boolean) => void;
}

function parseRedisEndpoint(redisUrl: string): ParsedRedisEndpoint | null {
  if (!redisUrl) {
    return null;
  }

  try {
    const parsed = new URL(redisUrl);
    const port = parsed.port ? Number(parsed.port) : 6379;
    if (!parsed.hostname || !Number.isInteger(port) || port <= 0) {
      return null;
    }

    return { host: parsed.hostname, port, password: parsed.password };
  } catch {
    return null;
  }
}

function settlePing(state: PingAttemptState, ok: boolean): void {
  if (state.settled) {
    return;
  }

  state.settled = true;
  state.socket.destroy();
  state.resolve(ok);
}

function sendPingCommand(socket: net.Socket, password: string): void {
  const command = password ? `AUTH ${password}\r\nPING\r\n` : 'PING\r\n';
  socket.write(command);
}

function checkPongResponse(state: PingAttemptState, chunk: Buffer): void {
  if (chunk.toString('utf8').includes('+PONG')) {
    settlePing(state, true);
  }
}

function runPingAttempt(endpoint: ParsedRedisEndpoint, timeoutMs: number, resolve: (ok: boolean) => void): void {
  const socket = net.createConnection({ host: endpoint.host, port: endpoint.port });
  const state: PingAttemptState = { settled: false, socket, resolve };

  socket.setTimeout(timeoutMs);
  socket.once('connect', () => sendPingCommand(socket, endpoint.password));
  socket.on('data', (chunk: Buffer) => checkPongResponse(state, chunk));
  socket.once('timeout', () => settlePing(state, false));
  socket.once('error', () => settlePing(state, false));
  socket.once('end', () => settlePing(state, false));
}

/** Performs a lightweight TCP RESP `PING` check against the configured Redis server. */
export function pingRedisUrl(redisUrl: string = Redis.REDIS_URL, timeoutMs = 2000): Promise<boolean> {
  const endpoint = parseRedisEndpoint(redisUrl);
  if (!endpoint) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => runPingAttempt(endpoint, timeoutMs, resolve));
}
