import type { AnalysisCompletedEvent, AnalysisErrorEvent, AnalysisProgressEvent } from '@shared/types';

/** Minimal connected socket contract required to join report rooms. */
export interface SocketRoomClient {
  join(room: string): void | Promise<void>;
}

/** Minimal room broadcaster contract required to emit events. */
export interface SocketRoomEmitter {
  emit(event: string, payload: unknown): unknown;
}

/** Minimal Socket.io server subset required by `AnalysisProgressEmitter`. */
export interface SocketServerLike {
  to(room: string): SocketRoomEmitter;
  sockets: {
    sockets: {
      get(id: string): SocketRoomClient | undefined;
    };
  };
}

/** Emits typed analysis progress, completion, and error events to `report:${reportId}` rooms. */
export interface AnalysisProgressEmitter {
  joinRoom(socketId: string, reportId: string): void;
  emitProgress(event: AnalysisProgressEvent): void;
  emitCompleted(event: AnalysisCompletedEvent): void;
  emitError(event: AnalysisErrorEvent): void;
}

/** Optional Socket.io server initialization configuration. */
export interface SocketInitOptions {
  allowedOrigins?: readonly string[];
  requireOrigin?: boolean;
  maxConnectionsPerIp?: number;
  maxJoinEventsPerWindow?: number;
}

/** Standard Socket.io Engine CORS origin callback signature. */
export type SocketCorsCallback = (err: Error | null, allow?: boolean) => void;
