import { AnalysisStep, ErrorCode, ReportLanguage, TargetMarket } from '@shared/enums';
import type { AnalysisCompletedEvent, AnalysisErrorEvent, AnalysisJoinPayload, AnalysisProgressEvent } from '@shared/types';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ANALYSIS_SOCKET_EVENTS, useAnalysisSocket, type AnalysisSocketClient } from '../../../hooks/useAnalysisSocket';

interface FakeSocket extends AnalysisSocketClient {
  trigger: (event: string, payload?: unknown) => void;
  emitMock: ReturnType<typeof vi.fn>;
  disconnectMock: ReturnType<typeof vi.fn>;
}

function createFakeSocket(initialId = 'sock-123'): FakeSocket {
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  const emitMock = vi.fn();
  const disconnectMock = vi.fn();

  const socket: FakeSocket = {
    id: initialId,
    connected: false,
    emitMock,
    disconnectMock,
    on: (event: string, listener: (...args: unknown[]) => void): FakeSocket => {
      const bucket = listeners.get(event) ?? new Set<(...args: unknown[]) => void>();
      bucket.add(listener);
      listeners.set(event, bucket);
      return socket;
    },
    off: (event: string, listener: (...args: unknown[]) => void): FakeSocket => {
      listeners.get(event)?.delete(listener);
      return socket;
    },
    emit: (event: string, payload: AnalysisJoinPayload): FakeSocket => {
      emitMock(event, payload);
      return socket;
    },
    disconnect: (): FakeSocket => {
      socket.connected = false;
      disconnectMock();
      return socket;
    },
    trigger: (event: string, payload?: unknown): void => {
      const handlers = listeners.get(event);
      if (!handlers) {
        return;
      }
      for (const handler of handlers) {
        handler(payload);
      }
    },
  };

  return socket;
}

describe('useAnalysisSocket', () => {
  it('tracks live progress and completed events for the active reportId and ignores other reportIds', () => {
    const fakeSocket = createFakeSocket('sock-abc');
    const { result, unmount } = renderHook(() => useAnalysisSocket({ socketFactory: () => fakeSocket }));

    act(() => {
      fakeSocket.connected = true;
      fakeSocket.trigger('connect');
    });

    expect(result.current.isConnected).toBe(true);
    expect(result.current.socketId).toBe('sock-abc');

    act(() => {
      result.current.startTrackingReport('rep-1');
    });

    const progressPayload: AnalysisProgressEvent = {
      reportId: 'rep-1',
      step: AnalysisStep.AI_ANALYZING,
      progress: 55,
      message: 'Analyzing CV...',
    };
    const foreignProgress: AnalysisProgressEvent = {
      reportId: 'rep-other',
      step: AnalysisStep.EXTRACTING,
      progress: 30,
      message: 'Should be ignored',
    };
    const completedPayload: AnalysisCompletedEvent = {
      reportId: 'rep-1',
      encryptedPayload: 'iv.tag.cipher',
      preview: {
        reportId: 'rep-1',
        createdAt: '2026-12-27T10:00:00.000Z',
        targetMarket: TargetMarket.PL_EU,
        language: ReportLanguage.PL,
        atsParsable: true,
        hasJobDescription: false,
        overallScore: 76,
        summary: 'Good resume.',
        criticalIssues: ['Add metrics'],
        totalCriticalIssuesCount: 2,
        totalBulletRewritesCount: 3,
        totalMissingKeywordsCount: 0,
      },
    };

    act(() => {
      fakeSocket.trigger(ANALYSIS_SOCKET_EVENTS.progress, progressPayload);
      fakeSocket.trigger(ANALYSIS_SOCKET_EVENTS.progress, foreignProgress);
    });
    expect(result.current.progressEvent).toEqual(progressPayload);

    act(() => {
      fakeSocket.trigger(ANALYSIS_SOCKET_EVENTS.completed, completedPayload);
    });
    expect(result.current.completedEvent).toEqual(completedPayload);

    unmount();
    expect(fakeSocket.disconnectMock).toHaveBeenCalledTimes(1);
  });

  it('buffers fast WebSocket error events arriving before HTTP 202 resolves and replays them on startTrackingReport', () => {
    const fakeSocket = createFakeSocket('sock-race');
    const { result } = renderHook(() => useAnalysisSocket({ socketFactory: () => fakeSocket }));

    act(() => {
      fakeSocket.connected = true;
      fakeSocket.trigger('connect');
      result.current.prepareForSubmission();
    });

    const earlyError: AnalysisErrorEvent = {
      reportId: 'rep-fast-fail',
      code: ErrorCode.UNPARSABLE_PDF,
      message: 'PDF text layer empty',
      meta: { extractedChars: 12 },
    };

    act(() => {
      fakeSocket.trigger(ANALYSIS_SOCKET_EVENTS.error, earlyError);
    });
    expect(result.current.errorEvent).toBeNull();

    act(() => {
      result.current.startTrackingReport('rep-fast-fail');
    });
    expect(result.current.errorEvent).toEqual(earlyError);
  });

  it('re-emits analysis:join after a reconnect while an analysis is in progress', () => {
    const fakeSocket = createFakeSocket('sock-initial');
    const { result } = renderHook(() => useAnalysisSocket({ socketFactory: () => fakeSocket }));

    act(() => {
      fakeSocket.connected = true;
      fakeSocket.trigger('connect');
      result.current.startTrackingReport('rep-reconnect');
    });

    fakeSocket.emitMock.mockClear();

    act(() => {
      fakeSocket.connected = false;
      fakeSocket.trigger('disconnect');
    });
    expect(result.current.isConnected).toBe(false);

    act(() => {
      fakeSocket.id = 'sock-reconnected';
      fakeSocket.connected = true;
      fakeSocket.trigger('connect');
    });

    expect(result.current.isConnected).toBe(true);
    expect(result.current.socketId).toBe('sock-reconnected');
    expect(fakeSocket.emitMock).toHaveBeenCalledWith(ANALYSIS_SOCKET_EVENTS.join, { reportId: 'rep-reconnect' });
  });
});
