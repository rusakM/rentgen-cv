import type { FullAnalysisReport } from '@shared/types';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../../core/errors.js';
import { createReportCryptoService } from '../../../services/reportCryptoService.js';

const TEST_KEY = 'fedcba9876543210'.repeat(4);

const sampleReport: FullAnalysisReport = {
  reportId: '22222222-2222-4222-8222-222222222222',
  createdAt: '2026-12-24T20:00:00.000Z',
  targetMarket: 'US_UK_GLOBAL',
  language: 'EN',
  atsParsable: true,
  hasJobDescription: false,
  overallScore: 68,
  categories: {
    atsReadability: 80,
    impactAndMetrics: 55,
    keywordsMatch: null,
    structureAndFormatting: 72,
  },
  summary: 'Strong tech stack, missing quantified impact.',
  criticalIssues: ['Photo present on US resume', 'No metrics in work history', 'Summary too generic'],
  missingKeywords: [],
  bulletRewrites: [
    {
      original: 'Worked on backend microservices.',
      improved: 'Scaled backend microservices to [X] RPS, reducing p95 latency by [Y%].',
      reason: 'Replaces passive responsibility with measurable XYZ outcome.',
    },
  ],
  actionPlan: ['Remove headshot', 'Add metrics to top 3 bullets'],
};

function flipFirstByte(base64UrlSegment: string): string {
  const buf = Buffer.from(base64UrlSegment, 'base64url');
  const firstByte = buf[0];
  if (firstByte === undefined) {
    throw new Error('Expected non-empty segment');
  }
  buf[0] = firstByte ^ 0xff;
  return buf.toString('base64url');
}

describe('ReportCryptoService.decrypt', () => {
  it('decrypts a valid payload back to an identical FullAnalysisReport for the matching reportId', () => {
    const service = createReportCryptoService(TEST_KEY);
    const encrypted = service.encrypt(sampleReport.reportId, sampleReport);

    const decrypted = service.decrypt(sampleReport.reportId, encrypted);

    expect(decrypted).toEqual(sampleReport);
  });

  it('throws INVALID_ENCRYPTED_PAYLOAD when token format or segment lengths are malformed', () => {
    const service = createReportCryptoService(TEST_KEY);

    for (const malformed of ['only-one-part', 'two.parts', 'four.parts.in.token', 'a..c', 'short.short.cipher']) {
      expect(() => service.decrypt(sampleReport.reportId, malformed)).toThrowError(AppError);
      try {
        service.decrypt(sampleReport.reportId, malformed);
      } catch (err) {
        expect((err as AppError).code).toBe('INVALID_ENCRYPTED_PAYLOAD');
        expect((err as AppError).statusCode).toBe(400);
      }
    }
  });

  it('throws DECRYPTION_FAILED when reportId AAD does not match (payload swap attack)', () => {
    const service = createReportCryptoService(TEST_KEY);
    const encrypted = service.encrypt(sampleReport.reportId, sampleReport);
    const otherReportId = '33333333-3333-4333-8333-333333333333';

    try {
      service.decrypt(otherReportId, encrypted);
      expect.fail('Expected DECRYPTION_FAILED error');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe('DECRYPTION_FAILED');
      expect((err as AppError).statusCode).toBe(403);
    }
  });

  it('throws DECRYPTION_FAILED when 1 byte of authTag or ciphertext is tampered with', () => {
    const service = createReportCryptoService(TEST_KEY);
    const [iv, authTag, ciphertext] = service.encrypt(sampleReport.reportId, sampleReport).split('.');

    const tamperedAuthTag = `${iv}.${flipFirstByte(authTag ?? '')}.${ciphertext}`;
    const tamperedCiphertext = `${iv}.${authTag}.${flipFirstByte(ciphertext ?? '')}`;

    for (const tampered of [tamperedAuthTag, tamperedCiphertext]) {
      try {
        service.decrypt(sampleReport.reportId, tampered);
        expect.fail('Expected DECRYPTION_FAILED error');
      } catch (err) {
        expect(err).toBeInstanceOf(AppError);
        expect((err as AppError).code).toBe('DECRYPTION_FAILED');
        expect((err as AppError).statusCode).toBe(403);
      }
    }
  });
});
