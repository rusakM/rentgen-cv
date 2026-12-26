import type {
  ExportPdfRequest,
  FullAnalysisReport,
  SendEmailRequest,
  SendEmailResponse,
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

/** Binary attachment payload delivered by `EmailService`. */
export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

/** Normalized mail payload passed to an injectable SMTP transporter. */
export interface EmailMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
  attachments: EmailAttachment[];
}

/** Minimal SMTP transporter contract (satisfied by `nodemailer.Transporter`). */
export interface EmailTransporter {
  sendMail(message: EmailMessage): Promise<unknown>;
}

/** Input required to deliver a full ATS report PDF via transactional email. */
export interface SendReportEmailInput {
  recipientEmail: string;
  report: FullAnalysisReport;
  pdfBuffer: Buffer;
}

/** Optional overrides for `createEmailService`. */
export interface EmailServiceDeps {
  transporter?: EmailTransporter;
  fromAddress?: string;
  translations?: TranslationService;
}

/** Sends one-shot localized PDF report emails via Brevo SMTP without storing PII. */
export interface EmailService {
  sendReportEmail(input: SendReportEmailInput): Promise<void>;
}

/** Privacy-safe operational logger callback (must never log email addresses or CV text). */
export type SafeStatusLogger = (message: string) => void;

/** Dependencies required to verify payment, decrypt payloads, export PDFs, and send emails. */
export interface ReportAccessServiceDeps {
  paymentSessionRepo: PaymentSessionRepository;
  paymentService: Pick<StripePaymentService, 'verifyCheckoutSessionPaid'>;
  reportCrypto: ReportCryptoService;
  pdfReportService?: PdfReportService;
  emailService?: EmailService;
  logEvent?: SafeStatusLogger;
}

/** Handles payment verification, AES decryption, PDF export, and one-shot email delivery. */
export interface ReportAccessService {
  unlockReport(input: UnlockReportRequest): Promise<UnlockReportResponse>;
  exportPdf(input: ExportPdfRequest): Promise<ExportedPdfResult>;
  sendEmail(input: SendEmailRequest): Promise<SendEmailResponse>;
}

/** Optional overrides for `reportsController.setupRouting`. */
export interface ReportsControllerDeps {
  reportAccessService: ReportAccessService;
}
