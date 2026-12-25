import type {
  AnalysisCompletedEvent,
  AnalysisErrorEvent,
  AnalysisProgressEvent,
} from '@shared/types';
import { describe, expect, it, vi } from 'vitest';
import type { SocketRoomClient, SocketServerLike } from '../../../models/sockets.js';
import { createAnalysisProgressEmitter } from '../../../sockets/analysisProgressEmitter.js';

describe('AnalysisProgressEmitter', () => {
  it('joins an active socket into report:${reportId} and safely skips unknown socketIds', () => {
    const join = vi.fn<SocketRoomClient['join']>();
    const to = vi.fn<SocketServerLike['to']>();

    const mockServer: SocketServerLike = {
      to,
      sockets: {
        sockets: {
          get: vi.fn((id: string) => (id === 'sock-1' ? { join } : undefined)),
        },
      },
    };

    const emitter = createAnalysisProgressEmitter(mockServer);
    emitter.joinRoom('sock-1', '11111111-1111-4111-8111-111111111111');
    emitter.joinRoom('missing-sock', '11111111-1111-4111-8111-111111111111');

    expect(join).toHaveBeenCalledTimes(1);
    expect(join).toHaveBeenCalledWith('report:11111111-1111-4111-8111-111111111111');
  });

  it('emits analysis:progress, analysis:completed, and analysis:error to the matching report room', () => {
    const emit = vi.fn();
    const to = vi.fn<SocketServerLike['to']>().mockReturnValue({ emit });
    const mockServer: SocketServerLike = {
      to,
      sockets: {
        sockets: {
          get: vi.fn(),
        },
      },
    };

    const reportId = '33333333-3333-4333-8333-333333333333';
    const emitter = createAnalysisProgressEmitter(mockServer);

    const progressEvent: AnalysisProgressEvent = {
      reportId,
      step: 'AI_ANALYZING',
      progress: 55,
      message: 'Analyzing CV with AI',
    };
    const completedEvent: AnalysisCompletedEvent = {
      reportId,
      encryptedPayload: 'iv.tag.cipher',
      preview: {
        reportId,
        createdAt: '2026-12-25T17:00:00.000Z',
        targetMarket: 'PL_EU',
        language: 'PL',
        atsParsable: true,
        hasJobDescription: false,
        overallScore: 78,
        summary: 'Dobry profil.',
        criticalIssues: ['Brak liczb'],
        totalCriticalIssuesCount: 1,
        totalBulletRewritesCount: 3,
        totalMissingKeywordsCount: 0,
      },
    };
    const errorEvent: AnalysisErrorEvent = {
      reportId,
      code: 'CV_TOO_LONG',
      message: 'CV too long',
      meta: { extractedChars: 26000, maxChars: 25000 },
    };

    emitter.emitProgress(progressEvent);
    emitter.emitCompleted(completedEvent);
    emitter.emitError(errorEvent);

    expect(to).toHaveBeenCalledTimes(3);
    expect(to).toHaveBeenNthCalledWith(1, `report:${reportId}`);
    expect(to).toHaveBeenNthCalledWith(2, `report:${reportId}`);
    expect(to).toHaveBeenNthCalledWith(3, `report:${reportId}`);

    expect(emit).toHaveBeenNthCalledWith(1, 'analysis:progress', progressEvent);
    expect(emit).toHaveBeenNthCalledWith(2, 'analysis:completed', completedEvent);
    expect(emit).toHaveBeenNthCalledWith(3, 'analysis:error', errorEvent);
  });
});
