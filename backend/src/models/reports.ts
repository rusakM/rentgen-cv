import type {
  ExportPdfRequest,
  FullAnalysisReport,
  UnlockReportRequest,
  UnlockReportResponse,
} from '@shared/types';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import type { PaymentSessionRepository } from '../repositories/paymentSessionRepository.js';
import type { ReportCryptoService } from '../services/reportCryptoService.js';
import type { StripePaymentService } from './payments.js';
import type { TranslationService } from './translations.js';

/** Optional dependencies injected into `createPdfReportService`. */
export interface PdfReportServiceDeps {
  renderDoc?: (docDefinition: TDocumentDefinitions) => Promise<Buffer>;
  translations?: TranslationService;
}

/** Generates branded bilingual PDF reports in RAM using `pdfmake`. */
export interface PdfReportService {
  generatePdf(report: FullAnalysisReport): Promise<Buffer>;
}

/** Generated PDF buffer paired with localized attachment filename. */
export interface ExportedPdfResult {
  buffer: Buffer;
  filename: string;
}

/** Dependencies required to verify payment, decrypt payloads, and export reports. */
export interface ReportAccessServiceDeps {
  paymentSessionRepo: PaymentSessionRepository;
  paymentService: Pick<StripePaymentService, 'verifyCheckoutSessionPaid'>;
  reportCrypto: ReportCryptoService;
  pdfReportService?: PdfReportService;
}

/** Handles payment verification, AES decryption, and PDF export orchestration. */
export interface ReportAccessService {
  unlockReport(input: UnlockReportRequest): Promise<UnlockReportResponse>;
  exportPdf(input: ExportPdfRequest): Promise<ExportedPdfResult>;
}

/** Optional overrides for `reportsController.setupRouting`. */
export interface ReportsControllerDeps {
  reportAccessService: ReportAccessService;
}
