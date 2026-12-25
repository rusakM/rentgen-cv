import type { Socket } from 'socket.io';
import { analysisJoinSchema } from '../../schemas/socketSchema.js';
import { getReportRoom, SOCKET_EVENTS } from '../events.js';

function notifyJoinAck(ack: unknown, joined: boolean): void {
  if (typeof ack === 'function') {
    ack({ joined });
  }
}

function handleAnalysisJoin(socket: Socket, payload: unknown, ack?: unknown): void {
  const { error, value } = analysisJoinSchema.validate(payload, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error || !value) {
    notifyJoinAck(ack, false);
    return;
  }

  void socket.join(getReportRoom(value.reportId));
  notifyJoinAck(ack, true);
}

/** Registers all `analysis:*` client-to-server socket listeners onto a connected socket. */
export function registerAnalysisHandlers(socket: Socket): void {
  socket.on(SOCKET_EVENTS.analysis.join, function onAnalysisJoin(payload: unknown, ack?: unknown) {
    handleAnalysisJoin(socket, payload, ack);
  });
}
