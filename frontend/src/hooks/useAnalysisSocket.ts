import type { AnalysisCompletedEvent, AnalysisErrorEvent, AnalysisJoinPayload, AnalysisProgressEvent } from '@shared/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { App } from '../core/env';

export const ANALYSIS_SOCKET_EVENTS = {
  join: 'analysis:join',
  progress: 'analysis:progress',
  completed: 'analysis:completed',
  error: 'analysis:error',
} as const;

export interface AnalysisSocketClient {
  id?: string;
  connected: boolean;
  on: (event: string, listener: (...args: unknown[]) => void) => unknown;
  off: (event: string, listener: (...args: unknown[]) => void) => unknown;
  emit: (event: string, payload: AnalysisJoinPayload) => unknown;
  disconnect: () => unknown;
}

export type SocketFactory = (url: string) => AnalysisSocketClient;

export interface UseAnalysisSocketOptions {
  url?: string;
  socketFactory?: SocketFactory;
}

export interface AnalysisSocketState {
  socketId: string | null;
  isConnected: boolean;
  activeReportId: string | null;
  progressEvent: AnalysisProgressEvent | null;
  completedEvent: AnalysisCompletedEvent | null;
  errorEvent: AnalysisErrorEvent | null;
  prepareForSubmission: () => void;
  startTrackingReport: (reportId: string) => void;
  resetTracking: () => void;
}

type BufferedAnalysisEvent =
  | { kind: 'progress'; payload: AnalysisProgressEvent }
  | { kind: 'completed'; payload: AnalysisCompletedEvent }
  | { kind: 'error'; payload: AnalysisErrorEvent };

interface SocketBindingCallbacks {
  onConnect: (socket: AnalysisSocketClient) => void;
  onDisconnect: () => void;
  onEvent: (event: BufferedAnalysisEvent) => void;
}

function createDefaultSocket(url: string): AnalysisSocketClient {
  return io(url || undefined, {
    autoConnect: true,
    transports: ['websocket', 'polling'],
  });
}

function hasStringReportId(value: unknown): value is { reportId: string } {
  return typeof value === 'object' && value !== null && 'reportId' in value && typeof (value as { reportId?: unknown }).reportId === 'string';
}

function bindSocketListeners(socket: AnalysisSocketClient, callbacks: SocketBindingCallbacks): () => void {
  const onConnect = (): void => callbacks.onConnect(socket);
  const onProgress = (payload: unknown): void => {
    if (hasStringReportId(payload)) {
      callbacks.onEvent({ kind: 'progress', payload: payload as AnalysisProgressEvent });
    }
  };
  const onCompleted = (payload: unknown): void => {
    if (hasStringReportId(payload)) {
      callbacks.onEvent({ kind: 'completed', payload: payload as AnalysisCompletedEvent });
    }
  };
  const onError = (payload: unknown): void => {
    if (hasStringReportId(payload)) {
      callbacks.onEvent({ kind: 'error', payload: payload as AnalysisErrorEvent });
    }
  };

  socket.on('connect', onConnect);
  socket.on('disconnect', callbacks.onDisconnect);
  socket.on(ANALYSIS_SOCKET_EVENTS.progress, onProgress);
  socket.on(ANALYSIS_SOCKET_EVENTS.completed, onCompleted);
  socket.on(ANALYSIS_SOCKET_EVENTS.error, onError);

  if (socket.connected) {
    onConnect();
  }

  return (): void => {
    socket.off('connect', onConnect);
    socket.off('disconnect', callbacks.onDisconnect);
    socket.off(ANALYSIS_SOCKET_EVENTS.progress, onProgress);
    socket.off(ANALYSIS_SOCKET_EVENTS.completed, onCompleted);
    socket.off(ANALYSIS_SOCKET_EVENTS.error, onError);
    socket.disconnect();
  };
}

export function useAnalysisSocket(options: UseAnalysisSocketOptions = {}): AnalysisSocketState {
  const socketUrl = options.url ?? App.SOCKET_URL;
  const socketFactoryRef = useRef<SocketFactory>(options.socketFactory ?? createDefaultSocket);
  socketFactoryRef.current = options.socketFactory ?? createDefaultSocket;

  const socketRef = useRef<AnalysisSocketClient | null>(null);
  const activeReportIdRef = useRef<string | null>(null);
  const isAwaitingReportIdRef = useRef<boolean>(false);
  const hasTerminalEventRef = useRef<boolean>(false);
  const bufferedEventsRef = useRef<BufferedAnalysisEvent[]>([]);

  const [socketId, setSocketId] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [progressEvent, setProgressEvent] = useState<AnalysisProgressEvent | null>(null);
  const [completedEvent, setCompletedEvent] = useState<AnalysisCompletedEvent | null>(null);
  const [errorEvent, setErrorEvent] = useState<AnalysisErrorEvent | null>(null);

  const applyBufferedOrLiveEvent = useCallback((event: BufferedAnalysisEvent): void => {
    if (event.kind === 'progress') {
      setProgressEvent(event.payload);
      return;
    }
    if (event.kind === 'completed') {
      hasTerminalEventRef.current = true;
      setCompletedEvent(event.payload);
      return;
    }
    hasTerminalEventRef.current = true;
    setErrorEvent(event.payload);
  }, []);

  const routeIncomingEvent = useCallback(
    (event: BufferedAnalysisEvent): void => {
      if (isAwaitingReportIdRef.current && activeReportIdRef.current === null) {
        bufferedEventsRef.current.push(event);
        return;
      }
      if (activeReportIdRef.current !== null && event.payload.reportId === activeReportIdRef.current) {
        applyBufferedOrLiveEvent(event);
      }
    },
    [applyBufferedOrLiveEvent],
  );

  const handleSocketConnect = useCallback((socket: AnalysisSocketClient): void => {
    setIsConnected(true);
    setSocketId(socket.id ?? null);
    if (activeReportIdRef.current && !hasTerminalEventRef.current) {
      socket.emit(ANALYSIS_SOCKET_EVENTS.join, { reportId: activeReportIdRef.current });
    }
  }, []);

  const handleSocketDisconnect = useCallback((): void => {
    setIsConnected(false);
    setSocketId(null);
  }, []);

  useEffect(() => {
    const socket = socketFactoryRef.current(socketUrl);
    socketRef.current = socket;
    const unbind = bindSocketListeners(socket, {
      onConnect: handleSocketConnect,
      onDisconnect: handleSocketDisconnect,
      onEvent: routeIncomingEvent,
    });

    return (): void => {
      unbind();
      socketRef.current = null;
    };
  }, [socketUrl, handleSocketConnect, handleSocketDisconnect, routeIncomingEvent]);

  const prepareForSubmission = useCallback((): void => {
    activeReportIdRef.current = null;
    isAwaitingReportIdRef.current = true;
    hasTerminalEventRef.current = false;
    bufferedEventsRef.current = [];
    setActiveReportId(null);
    setProgressEvent(null);
    setCompletedEvent(null);
    setErrorEvent(null);
  }, []);

  const startTrackingReport = useCallback(
    (reportId: string): void => {
      isAwaitingReportIdRef.current = false;
      activeReportIdRef.current = reportId;
      setActiveReportId(reportId);

      const pendingEvents = bufferedEventsRef.current;
      bufferedEventsRef.current = [];
      for (const event of pendingEvents) {
        if (event.payload.reportId === reportId) {
          applyBufferedOrLiveEvent(event);
        }
      }

      if (!hasTerminalEventRef.current && socketRef.current?.connected) {
        socketRef.current.emit(ANALYSIS_SOCKET_EVENTS.join, { reportId });
      }
    },
    [applyBufferedOrLiveEvent],
  );

  const resetTracking = useCallback((): void => {
    activeReportIdRef.current = null;
    isAwaitingReportIdRef.current = false;
    hasTerminalEventRef.current = false;
    bufferedEventsRef.current = [];
    setActiveReportId(null);
    setProgressEvent(null);
    setCompletedEvent(null);
    setErrorEvent(null);
  }, []);

  return {
    socketId,
    isConnected,
    activeReportId,
    progressEvent,
    completedEvent,
    errorEvent,
    prepareForSubmission,
    startTrackingReport,
    resetTracking,
  };
}
