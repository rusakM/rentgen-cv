import { describe, expect, it } from 'vitest';
import { createReportCryptoService } from '../../../services/reportCryptoService.js';

describe('createReportCryptoService', () => {
  it('throws immediately on empty, wrong-length, or non-hex REPORT_ENCRYPTION_KEY', () => {
    expect(() => createReportCryptoService('')).toThrow(/64-character hex/i);
    expect(() => createReportCryptoService('abcd')).toThrow(/64-character hex/i);
    expect(() => createReportCryptoService('z'.repeat(64))).toThrow(/64-character hex/i);
    expect(() => createReportCryptoService('a'.repeat(63))).toThrow(/64-character hex/i);
    expect(() => createReportCryptoService('a'.repeat(65))).toThrow(/64-character hex/i);
  });

  it('creates service instance when provided a valid 64-char hex key', () => {
    const service = createReportCryptoService('0123456789abcdef'.repeat(4));

    expect(typeof service.encrypt).toBe('function');
    expect(typeof service.decrypt).toBe('function');
  });
});
