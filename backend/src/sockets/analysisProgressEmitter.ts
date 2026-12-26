import type { AnalysisCompletedEvent, AnalysisErrorEvent, AnalysisProgressEvent } from '@shared/types';
import type { AnalysisProgressEmitter, SocketServerLike } from '../models/sockets.js';
import { getReportRoom, SOCKET_EVENTS } from './events.js';

function joinReportRoom(io: SocketServerLike, socketId: string, reportId: string): void {
  const socket = io.sockets.sockets.get(socketId);
  if (socket) {
    void socket.join(getReportRoom(reportId));
  }
}

function emitProgressEvent(io: SocketServerLike, event: AnalysisProgressEvent): void {
  io.to(getReportRoom(event.reportId)).emit(SOCKET_EVENTS.analysis.progress, event);
}

function emitCompletedEvent(io: SocketServerLike, event: AnalysisCompletedEvent): void {
  io.to(getReportRoom(event.reportId)).emit(SOCKET_EVENTS.analysis.completed, event);
}

function emitErrorEvent(io: SocketServerLike, event: AnalysisErrorEvent): void {
  io.to(getReportRoom(event.reportId)).emit(SOCKET_EVENTS.analysis.error, event);
}

/** Creates an emitter delivering typed analysis events into `report:${reportId}` rooms. */
export function createAnalysisProgressEmitter(io: SocketServerLike): AnalysisProgressEmitter {
  return {
    joinRoom: (socketId: string, reportId: string): void => joinReportRoom(io, socketId, reportId),
    emitProgress: (event: AnalysisProgressEvent): void => emitProgressEvent(io, event),
    emitCompleted: (event: AnalysisCompletedEvent): void => emitCompletedEvent(io, event),
    emitError: (event: AnalysisErrorEvent): void => emitErrorEvent(io, event),
  };
}
