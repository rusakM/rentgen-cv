import type {
  AnalysisCompletedEvent,
  AnalysisErrorEvent,
  AnalysisProgressEvent,
  GeminiAnalysisOutput,
} from '@shared/types';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import type { AnalyzePipelineDeps } from '../../../models/analysis.js';
import { createAnalyzePipelineService } from '../../../services/analyzePipelineService.js';

function createSampleAiOutput(): GeminiAnalysisOutput {
  return {
    overallScore: 79,
    categories: {
      atsReadability: 88,
      impactAndMetrics: 70,
      keywordsMatch: 75,
      structureAndFormatting: 82,
    },
    summary: 'Mocny profil techniczny, warto dopisać liczby w dwóch projektach.',
    criticalIssues: ['Brak metryk w roli 2023', 'Brak klauzuli RODO', 'Zbyt długi wstęp'],
    missingKeywords: ['Kubernetes'],
    bulletRewrites: [
      {
        original: 'Tworzyłem mikroserwisy.',
        improved: 'Zbudowałem 4 mikroserwisy w Node.js obsługujące [X] req/min.',
        reason: 'Dodaje skalę.',
      },
    ],
    actionPlan: ['Dodaj liczby', 'Dopisz RODO'],
  };
}

function createMockDeps(): {
  deps: AnalyzePipelineDeps;
  progressEvents: AnalysisProgressEvent[];
  completedEvents: AnalysisCompletedEvent[];
  errorEvents: AnalysisErrorEvent[];
} {
  const progressEvents: AnalysisProgressEvent[] = [];
  const completedEvents: AnalysisCompletedEvent[] = [];
  const errorEvents: AnalysisErrorEvent[] = [];

  const deps: AnalyzePipelineDeps = {
    pdfParser: {
      parse: vi.fn().mockResolvedValue({
        text: 'Normalized CV text with enough words and characters for ATS readability check.',
        pageCount: 1,
        charCount: 150,
        wordCount: 22,
      }),
    },
    rateLimiter: {
      checkLimit: vi.fn(),
      increment: vi.fn().mockResolvedValue(1),
    },
    geminiAnalyzer: {
      analyze: vi.fn().mockResolvedValue(createSampleAiOutput()),
    },
    paymentSessionRepo: {
      create: vi.fn().mockResolvedValue({
        reportId: '11111111-1111-4111-8111-111111111111',
        status: 'UNPAID',
        stripeSessionId: null,
        pdfExportedCount: 0,
        emailSent: false,
        createdAt: new Date('2026-12-25T20:00:00.000Z'),
        paidAt: null,
      }),
      findById: vi.fn(),
      markPending: vi.fn(),
      markPaidIdempotent: vi.fn(),
      incrementPdfCount: vi.fn(),
      claimEmailSend: vi.fn(),
      rollbackEmailSend: vi.fn(),
    },
    reportCrypto: {
      encrypt: vi.fn().mockReturnValue('iv.tag.cipher'),
      decrypt: vi.fn(),
    },
    emitter: {
      joinRoom: vi.fn(),
      emitProgress: vi.fn((ev) => {
        progressEvents.push(ev);
      }),
      emitCompleted: vi.fn((ev) => {
        completedEvents.push(ev);
      }),
      emitError: vi.fn((ev) => {
        errorEvents.push(ev);
      }),
    },
    now: () => new Date('2026-12-25T20:00:00.000Z'),
  };

  return { deps, progressEvents, completedEvents, errorEvents };
}

describe('AnalyzePipelineService.runAnalysis', () => {
  it('runs steps in order, increments Redis after PDF parse, creates UNPAID session, encrypts report, and emits completion', async () => {
    const { deps, progressEvents, completedEvents, errorEvents } = createMockDeps();
    const pipeline = createAnalyzePipelineService(deps);

    await pipeline.runAnalysis({
      reportId: '11111111-1111-4111-8111-111111111111',
      clientIp: '203.0.113.5',
      pdfBuffer: Buffer.from('%PDF-1.7\nsample'),
      targetMarket: 'PL_EU',
      language: 'PL',
      jobDescription: 'Senior Node.js Engineer',
    });

    expect(progressEvents.map((e) => e.step)).toEqual([
      'VALIDATING',
      'EXTRACTING',
      'AI_ANALYZING',
      'FINALIZING',
    ]);
    expect(deps.rateLimiter.increment).toHaveBeenCalledWith('203.0.113.5');
    expect(deps.paymentSessionRepo.create).toHaveBeenCalledWith(
      '11111111-1111-4111-8111-111111111111',
    );
    expect(deps.reportCrypto.encrypt).toHaveBeenCalledTimes(1);
    expect(errorEvents).toEqual([]);
    expect(completedEvents).toHaveLength(1);
    expect(completedEvents[0]?.encryptedPayload).toBe('iv.tag.cipher');
    expect(completedEvents[0]?.preview.hasJobDescription).toBe(true);
    expect(completedEvents[0]?.preview.criticalIssues).toHaveLength(2);
    expect(completedEvents[0]?.preview.totalCriticalIssuesCount).toBe(3);
  });

  it('emits analysis:error on UNPARSABLE_PDF or CV_TOO_LONG without incrementing Redis, calling Gemini, or writing DB', async () => {
    for (const code of ['UNPARSABLE_PDF', 'CV_TOO_LONG', 'CORRUPTED_OR_ENCRYPTED_PDF'] as const) {
      const { deps, errorEvents, completedEvents } = createMockDeps();
      deps.pdfParser.parse = vi
        .fn()
        .mockRejectedValue(new AppError(code, 422, 'PDF rejected', { extractedChars: 12 }));

      const pipeline = createAnalyzePipelineService(deps);
      await pipeline.runAnalysis({
        reportId: '22222222-2222-4222-8222-222222222222',
        clientIp: '203.0.113.6',
        pdfBuffer: Buffer.from('%PDF-1.7\nscan'),
        targetMarket: 'PL_EU',
        language: 'PL',
      });

      expect(errorEvents).toEqual([
        {
          reportId: '22222222-2222-4222-8222-222222222222',
          code,
          message: 'PDF rejected',
          meta: { extractedChars: 12 },
        },
      ]);
      expect(completedEvents).toEqual([]);
      expect(deps.rateLimiter.increment).not.toHaveBeenCalled();
      expect(deps.geminiAnalyzer.analyze).not.toHaveBeenCalled();
      expect(deps.paymentSessionRepo.create).not.toHaveBeenCalled();
    }
  });

  it('emits AI_PROVIDER_TIMEOUT on Gemini failure without creating an orphan DB record', async () => {
    const { deps, errorEvents, completedEvents } = createMockDeps();
    deps.geminiAnalyzer.analyze = vi
      .fn()
      .mockRejectedValue(new AppError('AI_PROVIDER_TIMEOUT', 504, 'AI provider request timed out'));

    const pipeline = createAnalyzePipelineService(deps);
    await pipeline.runAnalysis({
      reportId: '33333333-3333-4333-8333-333333333333',
      clientIp: '203.0.113.7',
      pdfBuffer: Buffer.from('%PDF-1.7\nvalid'),
      targetMarket: 'US_UK_GLOBAL',
      language: 'EN',
    });

    expect(deps.rateLimiter.increment).toHaveBeenCalledWith('203.0.113.7');
    expect(deps.paymentSessionRepo.create).not.toHaveBeenCalled();
    expect(completedEvents).toEqual([]);
    expect(errorEvents).toEqual([
      {
        reportId: '33333333-3333-4333-8333-333333333333',
        code: 'AI_PROVIDER_TIMEOUT',
        message: 'AI provider request timed out',
      },
    ]);
  });
});
