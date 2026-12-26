import crypto from 'node:crypto';
import { ErrorCode } from '@shared/enums';
import type { AnalysisReportPreview, FullAnalysisReport } from '@shared/types';
import { Crypto } from '../core/env.js';
import { HttpStatus } from '../core/enums.js';
import { AppError } from '../core/errors.js';

const ENCRYPTION_KEY_HEX_REGEX = /^[0-9a-fA-F]{64}$/;
const BASE64URL_SEGMENT_REGEX = /^[A-Za-z0-9_-]+$/;
const GCM_ALGORITHM = 'aes-256-gcm';
const GCM_IV_LENGTH = 12;
const GCM_AUTH_TAG_LENGTH = 16;

/** Contract for stateless AES-256-GCM report payload encryption bound to `reportId` via AAD. */
export interface ReportCryptoService {
  encrypt(reportId: string, report: FullAnalysisReport): string;
  decrypt(reportId: string, encryptedPayload: string): FullAnalysisReport;
}

interface ParsedEncryptedPayload {
  iv: Buffer;
  authTag: Buffer;
  ciphertext: Buffer;
}

function parseEncryptionKey(keyHex: string): Buffer {
  if (!ENCRYPTION_KEY_HEX_REGEX.test(keyHex)) {
    throw new Error('REPORT_ENCRYPTION_KEY must be a 64-character hex string (32 bytes)');
  }

  return Buffer.from(keyHex, 'hex');
}

function parseEncryptedToken(encryptedPayload: string): ParsedEncryptedPayload {
  if (typeof encryptedPayload !== 'string') {
    throw new AppError(ErrorCode.INVALID_ENCRYPTED_PAYLOAD, HttpStatus.BAD_REQUEST, 'Invalid encrypted payload format');
  }

  const parts = encryptedPayload.split('.');
  if (parts.length !== 3) {
    throw new AppError(ErrorCode.INVALID_ENCRYPTED_PAYLOAD, HttpStatus.BAD_REQUEST, 'Invalid encrypted payload format');
  }

  const [ivPart, authTagPart, ciphertextPart] = parts;
  if (
    !ivPart ||
    !authTagPart ||
    !ciphertextPart ||
    !BASE64URL_SEGMENT_REGEX.test(ivPart) ||
    !BASE64URL_SEGMENT_REGEX.test(authTagPart) ||
    !BASE64URL_SEGMENT_REGEX.test(ciphertextPart)
  ) {
    throw new AppError(ErrorCode.INVALID_ENCRYPTED_PAYLOAD, HttpStatus.BAD_REQUEST, 'Invalid encrypted payload format');
  }

  const iv = Buffer.from(ivPart, 'base64url');
  const authTag = Buffer.from(authTagPart, 'base64url');
  const ciphertext = Buffer.from(ciphertextPart, 'base64url');

  if (iv.length !== GCM_IV_LENGTH || authTag.length !== GCM_AUTH_TAG_LENGTH || ciphertext.length === 0) {
    throw new AppError(ErrorCode.INVALID_ENCRYPTED_PAYLOAD, HttpStatus.BAD_REQUEST, 'Invalid encrypted payload format');
  }

  return { iv, authTag, ciphertext };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function encryptReportPayload(key: Buffer, reportId: string, report: FullAnalysisReport): string {
  const iv = crypto.randomBytes(GCM_IV_LENGTH);
  const cipher = crypto.createCipheriv(GCM_ALGORITHM, key, iv);
  cipher.setAAD(Buffer.from(reportId, 'utf8'));

  const serialized = JSON.stringify(report);
  const ciphertext = Buffer.concat([cipher.update(serialized, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${ciphertext.toString('base64url')}`;
}

function decryptReportPayload(key: Buffer, reportId: string, encryptedPayload: string): FullAnalysisReport {
  const { iv, authTag, ciphertext } = parseEncryptedToken(encryptedPayload);

  try {
    const decipher = crypto.createDecipheriv(GCM_ALGORITHM, key, iv);
    decipher.setAAD(Buffer.from(reportId, 'utf8'));
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed: unknown = JSON.parse(decrypted.toString('utf8'));
    if (!isPlainObject(parsed)) {
      throw new Error('Decrypted payload is not an object');
    }

    return parsed as unknown as FullAnalysisReport;
  } catch {
    throw new AppError(ErrorCode.DECRYPTION_FAILED, HttpStatus.FORBIDDEN, 'Failed to decrypt report payload');
  }
}

/** Builds the `ReportCryptoService` after validating the 32-byte encryption key fail-fast. */
export function createReportCryptoService(keyHex: string = Crypto.REPORT_ENCRYPTION_KEY): ReportCryptoService {
  const key = parseEncryptionKey(keyHex);

  return {
    encrypt: (reportId: string, report: FullAnalysisReport): string => encryptReportPayload(key, reportId, report),
    decrypt: (reportId: string, encryptedPayload: string): FullAnalysisReport => decryptReportPayload(key, reportId, encryptedPayload),
  };
}

/** Creates the free preview payload while stripping paid fields (`categories`, full issues, keywords, rewrites, plan). */
export function createPreview(fullReport: FullAnalysisReport): AnalysisReportPreview {
  return {
    reportId: fullReport.reportId,
    createdAt: fullReport.createdAt,
    targetMarket: fullReport.targetMarket,
    language: fullReport.language,
    atsParsable: fullReport.atsParsable,
    hasJobDescription: fullReport.hasJobDescription,
    overallScore: fullReport.overallScore,
    summary: fullReport.summary,
    criticalIssues: fullReport.criticalIssues.slice(0, 2),
    totalCriticalIssuesCount: fullReport.criticalIssues.length,
    totalBulletRewritesCount: fullReport.bulletRewrites.length,
    totalMissingKeywordsCount: fullReport.missingKeywords.length,
  };
}
