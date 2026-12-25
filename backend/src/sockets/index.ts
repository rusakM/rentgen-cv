import type http from 'node:http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { App } from '../core/env.js';
import type { AnalysisProgressEmitter, SocketInitOptions } from '../models/sockets.js';
import { createAnalysisProgressEmitter } from './analysisProgressEmitter.js';
import { createSocketCorsOptions } from './cors.js';
import { registerAnalysisHandlers } from './handlers/analysisHandler.js';

let activeIoServer: SocketIOServer | null = null;
let activeEmitter: AnalysisProgressEmitter | null = null;

function handleSocketConnection(socket: Socket): void {
  registerAnalysisHandlers(socket);
}

/** Initializes the Socket.io server on the given HTTP server and wires domain handlers. */
export function initSockets(
  httpServer: http.Server,
  options: SocketInitOptions = {},
): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: createSocketCorsOptions(options.allowedOrigins ?? App.ALLOWED_ORIGINS),
  });

  io.on('connection', handleSocketConnection);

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
