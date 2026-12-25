import type {
  AnalysisCompletedEvent,
  AnalysisErrorEvent,
  AnalysisProgressEvent,
} from '@shared/types';
import type { AnalysisProgressEmitter, SocketServerLike } from '../models/sockets.js';
import { getReportRoom, SOCKET_EVENTS } from './events.js';

/** Creates an emitter delivering typed analysis events into `report:${reportId}` rooms. */
export function createAnalysisProgressEmitter(
  io: SocketServerLike,
): AnalysisProgressEmitter {
  return {
    joinRoom(socketId: string, reportId: string): void {
      const socket = io.sockets.sockets.get(socketId);
      if (!socket) {
        return;
      }

      void socket.join(getReportRoom(reportId));
    },

    emitProgress(event: AnalysisProgressEvent): void {
      io.to(getReportRoom(event.reportId)).emit(SOCKET_EVENTS.analysis.progress, event);
    },

    emitCompleted(event: AnalysisCompletedEvent): void {
      io.to(getReportRoom(event.reportId)).emit(SOCKET_EVENTS.analysis.completed, event);
    },

    emitError(event: AnalysisErrorEvent): void {
      io.to(getReportRoom(event.reportId)).emit(SOCKET_EVENTS.analysis.error, event);
    },
  };
}
