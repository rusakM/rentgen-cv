import { ErrorCode } from '@shared/enums';
import nodemailer from 'nodemailer';
import { Smtp } from '../core/env.js';
import { HttpStatus } from '../core/enums.js';
import { AppError } from '../core/errors.js';
import type { EmailService, EmailServiceDeps, EmailTransporter, SendReportEmailInput } from '../models/reports.js';
import { getReportPdfFilename } from './pdfReportService.js';
import { getDefaultTranslationService } from './translationService.js';

let cachedDefaultEmailService: EmailService | null = null;

function createSmtpTransporter(): EmailTransporter {
  if (!Smtp.HOST) {
    throw new AppError(ErrorCode.EMAIL_DELIVERY_FAILED, HttpStatus.BAD_GATEWAY, 'SMTP transport is not configured');
  }

  return nodemailer.createTransport({
    host: Smtp.HOST,
    port: Smtp.PORT,
    secure: Smtp.SECURE,
    auth: Smtp.USER ? { user: Smtp.USER, pass: Smtp.PASS } : undefined,
  });
}

async function deliverReportEmail(deps: EmailServiceDeps, transporterRef: { instance: EmailTransporter | null }, input: SendReportEmailInput): Promise<void> {
  const fromAddress = deps.fromAddress ?? Smtp.FROM;
  if (!fromAddress) {
    throw new AppError(ErrorCode.EMAIL_DELIVERY_FAILED, HttpStatus.BAD_GATEWAY, 'SMTP sender address is not configured');
  }

  const transporter = transporterRef.instance ?? (transporterRef.instance = createSmtpTransporter());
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
    throw new AppError(ErrorCode.EMAIL_DELIVERY_FAILED, HttpStatus.BAD_GATEWAY, 'Failed to deliver report email');
  }
}

/** Builds `EmailService` delivering localized PDF report attachments via Brevo SMTP. */
export function createEmailService(deps: EmailServiceDeps = {}): EmailService {
  const transporterRef: { instance: EmailTransporter | null } = { instance: deps.transporter ?? null };

  return {
    sendReportEmail: (input: SendReportEmailInput): Promise<void> => deliverReportEmail(deps, transporterRef, input),
  };
}

/** Lazily constructs and shares the default `EmailService` instance. */
export function getDefaultEmailService(): EmailService {
  if (!cachedDefaultEmailService) {
    cachedDefaultEmailService = createEmailService();
  }

  return cachedDefaultEmailService;
}
