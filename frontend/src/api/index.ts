import { ErrorCode, type ReportLanguage, type TargetMarket } from '@shared/enums';
import type {
  AnalyzeResponse,
  ApiErrorResponse,
  CheckoutRequest,
  CheckoutResponse,
  ExportPdfRequest,
  SendEmailRequest,
  SendEmailResponse,
  UnlockReportRequest,
  UnlockReportResponse,
} from '@shared/types';
import axios, { isAxiosError, type AxiosInstance } from 'axios';
import { App } from '../core/env';
import { API_ROUTES } from './routes';

const DEFAULT_TIMEOUT_MS = 30_000;
const PDF_EXPORT_TIMEOUT_MS = 60_000;
const TURNSTILE_HEADER = 'X-Turnstile-Token';
const KNOWN_ERROR_CODES = new Set<string>(Object.values(ErrorCode));

export interface AnalyzeCvInput {
  cvFile: File;
  targetMarket: TargetMarket;
  language: ReportLanguage;
  socketId: string;
  turnstileToken: string;
  jobDescription?: string;
}

export function createApiClient(baseURL: string = App.API_URL): AxiosInstance {
  return axios.create({
    baseURL,
    timeout: DEFAULT_TIMEOUT_MS,
    headers: {
      Accept: 'application/json',
    },
  });
}

export const apiClient: AxiosInstance = createApiClient();

function isValidErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && KNOWN_ERROR_CODES.has(value);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractApiErrorPayload(payload: unknown): ApiErrorResponse | null {
  if (!isPlainRecord(payload)) {
    return null;
  }
  const { code, message, meta } = payload;
  if (!isValidErrorCode(code) || typeof message !== 'string') {
    return null;
  }
  const normalized: ApiErrorResponse = { code, message };
  if (isPlainRecord(meta)) {
    normalized.meta = meta;
  }
  return normalized;
}

function readBlobWithFileReader(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (): void => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = (): void => {
      reject(reader.error ?? new Error('Failed to read error blob'));
    };
    reader.readAsText(blob);
  });
}

async function readBlobAsText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    return blob.text();
  }
  return readBlobWithFileReader(blob);
}

export function parseApiError(error: unknown): ApiErrorResponse {
  if (isAxiosError(error)) {
    const parsed = extractApiErrorPayload(error.response?.data);
    if (parsed) {
      return parsed;
    }
    return {
      code: ErrorCode.INTERNAL_ERROR,
      message: error.message || 'Request failed',
    };
  }
  if (error instanceof Error) {
    return {
      code: ErrorCode.INTERNAL_ERROR,
      message: error.message,
    };
  }
  return {
    code: ErrorCode.INTERNAL_ERROR,
    message: 'Unexpected error',
  };
}

export async function parseBlobApiError(error: unknown): Promise<ApiErrorResponse> {
  if (isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const rawText = await readBlobAsText(error.response.data);
      const parsedJson: unknown = JSON.parse(rawText);
      const extracted = extractApiErrorPayload(parsedJson);
      if (extracted) {
        return extracted;
      }
    } catch {
      // Fall through to generic Axios error parsing when blob is non-JSON
    }
  }
  return parseApiError(error);
}

export async function analyzeCv(input: AnalyzeCvInput, client: AxiosInstance = apiClient): Promise<AnalyzeResponse> {
  const formData = new FormData();
  formData.append('cvFile', input.cvFile);
  formData.append('targetMarket', input.targetMarket);
  formData.append('language', input.language);
  formData.append('socketId', input.socketId);
  if (input.jobDescription && input.jobDescription.trim().length > 0) {
    formData.append('jobDescription', input.jobDescription.trim());
  }

  const response = await client.post<AnalyzeResponse>(API_ROUTES.analysis.analyze, formData, {
    headers: {
      [TURNSTILE_HEADER]: input.turnstileToken,
    },
  });
  return response.data;
}

export async function createCheckout(payload: CheckoutRequest, client: AxiosInstance = apiClient): Promise<CheckoutResponse> {
  const response = await client.post<CheckoutResponse>(API_ROUTES.payments.checkout, payload);
  return response.data;
}

export async function unlockReport(payload: UnlockReportRequest, client: AxiosInstance = apiClient): Promise<UnlockReportResponse> {
  const response = await client.post<UnlockReportResponse>(API_ROUTES.reports.unlock, payload);
  return response.data;
}

export async function exportReportPdf(payload: ExportPdfRequest, client: AxiosInstance = apiClient): Promise<Blob> {
  const response = await client.post<Blob>(API_ROUTES.reports.exportPdf, payload, {
    responseType: 'blob',
    timeout: PDF_EXPORT_TIMEOUT_MS,
  });
  return response.data;
}

export async function sendReportEmail(payload: SendEmailRequest, client: AxiosInstance = apiClient): Promise<SendEmailResponse> {
  const response = await client.post<SendEmailResponse>(API_ROUTES.reports.sendEmail, payload);
  return response.data;
}
