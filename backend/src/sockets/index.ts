import type http from 'node:http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { App } from '../core/env.js';
import type { AnalysisProgressEmitter, SocketInitOptions } from '../models/sockets.js';
import { createAnalysisProgressEmitter } from './analysisProgressEmitter.js';
import { createSocketCorsOptions } from './cors.js';
import { registerAnalysisHandlers } from './handlers/analysisHandler.js';

const MAX_SOCKET_BUFFER_BYTES = 16 * 1024;
const DEFAULT_MAX_CONNECTIONS_PER_IP = 10;

let activeIoServer: SocketIOServer | null = null;
let activeEmitter: AnalysisProgressEmitter | null = null;

function extractHandshakeIp(socket: Socket): string {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  const rawForwarded = Array.isArray(forwarded) ? forwarded[forwarded.length - 1] : forwarded;
  if (typeof rawForwarded === 'string' && rawForwarded.trim().length > 0) {
    const parts = rawForwarded.split(',');
    const rightmostIp = parts[parts.length - 1]?.trim();
    if (rightmostIp) {
      return rightmostIp;
    }
  }

  return socket.handshake.address || 'unknown';
}

function releaseConnectionSlot(activePerIp: Map<string, number>, ip: string): void {
  const current = activePerIp.get(ip) ?? 0;
  if (current <= 1) {
    activePerIp.delete(ip);
  } else {
    activePerIp.set(ip, current - 1);
  }
}

function enforceConnectionCap(activePerIp: Map<string, number>, maxPerIp: number, socket: Socket, next: (err?: Error) => void): void {
  const clientIp = extractHandshakeIp(socket);
  const current = activePerIp.get(clientIp) ?? 0;
  if (current >= maxPerIp) {
    next(new Error('Too many concurrent socket connections'));
    return;
  }

  activePerIp.set(clientIp, current + 1);
  socket.once('disconnect', () => releaseConnectionSlot(activePerIp, clientIp));
  next();
}

/** Initializes the Socket.io server with CORS/Origin policy, small buffers, and per-IP connection limits. */
export function initSockets(httpServer: http.Server, options: SocketInitOptions = {}): SocketIOServer {
  const allowedOrigins = options.allowedOrigins ?? App.ALLOWED_ORIGINS;
  const requireOrigin = options.requireOrigin ?? App.NODE_ENV === 'production';
  const maxPerIp = options.maxConnectionsPerIp ?? DEFAULT_MAX_CONNECTIONS_PER_IP;
  const maxJoinEvents = options.maxJoinEventsPerWindow;
  const activeConnectionsPerIp = new Map<string, number>();

  const io = new SocketIOServer(httpServer, {
    cors: createSocketCorsOptions(allowedOrigins, requireOrigin),
    maxHttpBufferSize: MAX_SOCKET_BUFFER_BYTES,
    allowEIO3: false,
  });

  io.use((socket: Socket, next: (err?: Error) => void): void => enforceConnectionCap(activeConnectionsPerIp, maxPerIp, socket, next));
  io.on('connection', (socket: Socket): void => registerAnalysisHandlers(socket, maxJoinEvents));

  activeIoServer = io;
  activeEmitter = createAnalysisProgressEmitter(io);

  return io;
}

/** Returns the initialized Socket.io server instance, if available. */
export function getSocketServer(): SocketIOServer | null {
  return activeIoServer;
}

/** Returns the initialized `AnalysisProgressEmitter`, throwing if sockets were not started. */
export function getAnalysisProgressEmitter(): AnalysisProgressEmitter {
  if (!activeEmitter) {
    throw new Error('Sockets have not been initialized via initSockets()');
  }

  return activeEmitter;
}
