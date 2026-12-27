import { ErrorCode } from '@shared/enums';
import { AxiosError, type AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { parseApiError, parseBlobApiError } from '../../../api';

function createAxiosError(data: unknown, status = 400): AxiosError {
  const headers = {} as AxiosHeaders;
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    data,
    status,
    statusText: 'Error',
    headers,
    config: { headers },
  });
}

describe('parseApiError and parseBlobApiError', () => {
  it('extracts structured ApiErrorResponse including meta from Axios JSON errors', () => {
    const err = createAxiosError(
      {
        code: ErrorCode.RATE_LIMIT_EXCEEDED,
        message: 'Daily limit reached',
        meta: { retryAfterSeconds: 3600 },
      },
      429,
    );

    expect(parseApiError(err)).toEqual({
      code: ErrorCode.RATE_LIMIT_EXCEEDED,
      message: 'Daily limit reached',
      meta: { retryAfterSeconds: 3600 },
    });
  });

  it('decodes JSON ApiErrorResponse from Blob error payloads returned by blob endpoints', async () => {
    const payload = JSON.stringify({
      code: ErrorCode.PDF_EXPORT_LIMIT_REACHED,
      message: 'Export limit exceeded',
    });
    const blob = new Blob([payload], { type: 'application/json' });
    const err = createAxiosError(blob, 429);

    await expect(parseBlobApiError(err)).resolves.toEqual({
      code: ErrorCode.PDF_EXPORT_LIMIT_REACHED,
      message: 'Export limit exceeded',
    });
  });

  it('falls back to INTERNAL_ERROR on unknown network errors', () => {
    expect(parseApiError(new Error('Network Error'))).toEqual({
      code: ErrorCode.INTERNAL_ERROR,
      message: 'Network Error',
    });
  });
});
