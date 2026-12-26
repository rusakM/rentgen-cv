import nodemailer from 'nodemailer';
import { Smtp } from '../core/env.js';
import { AppError } from '../core/errors.js';
import type {
  EmailService,
  EmailServiceDeps,
  EmailTransporter,
  SendReportEmailInput,
} from '../models/reports.js';
import { getReportPdfFilename } from './pdfReportService.js';
import { getDefaultTranslationService } from './translationService.js';

let cachedDefaultEmailService: EmailService | null = null;

function createSmtpTransporter(): EmailTransporter {
  if (!Smtp.HOST) {
    throw new AppError('EMAIL_DELIVERY_FAILED', 502, 'SMTP transport is not configured');
  }

  return nodemailer.createTransport({
    host: Smtp.HOST,
    port: Smtp.PORT,
    secure: Smtp.SECURE,
    auth: Smtp.USER ? { user: Smtp.USER, pass: Smtp.PASS } : undefined,
  });
}

/** Builds `EmailService` delivering localized PDF report attachments via Brevo SMTP. */
export function createEmailService(deps: EmailServiceDeps = {}): EmailService {
  let cachedTransporter = deps.transporter ?? null;

  return {
    async sendReportEmail(input: SendReportEmailInput): Promise<void> {
      const fromAddress = deps.fromAddress ?? Smtp.FROM;
      if (!fromAddress) {
        throw new AppError('EMAIL_DELIVERY_FAILED', 502, 'SMTP sender address is not configured');
      }

      const transporter = cachedTransporter ?? (cachedTransporter = createSmtpTransporter());
      const translations = deps.translations ?? getDefaultTranslationService();
      const templates = await translations.getEmailTemplates(input.report.language);
      const scoreText = templates.scoreLine.replace('{score}', String(input.report.overallScore));

      try {
        await transporter.sendMail({
          from: fromAddress,
          to: input.recipientEmail,
          subject: templates.subject,
          text: `${templates.greeting}\n\n${templates.intro}\n${scoreText}\n\n${templates.footer}`,
          attachments: [
            {
              filename: getReportPdfFilename(input.report.language),
              content: input.pdfBuffer,
              contentType: 'application/pdf',
            },
          ],
        });
      } catch {
        throw new AppError('EMAIL_DELIVERY_FAILED', 502, 'Failed to deliver report email');
      }
    },
  };
}

/** Lazily constructs and shares the default `EmailService` instance. */
export function getDefaultEmailService(): EmailService {
  if (!cachedDefaultEmailService) {
    cachedDefaultEmailService = createEmailService();
  }

  return cachedDefaultEmailService;
}
