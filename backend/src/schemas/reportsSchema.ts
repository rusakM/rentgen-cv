import type { SendEmailRequest, UnlockReportRequest } from '@shared/types';
import Joi from 'joi';

const MAX_EMAIL_CHARS = 254;

/** Joi validation schema shared by report unlock and PDF export endpoints. */
export const reportAccessSchema = Joi.object<UnlockReportRequest>({
  reportId: Joi.string().uuid({ version: 'uuidv4' }).required(),
  encryptedPayload: Joi.string().trim().min(1).required(),
});

/** Joi validation schema for `POST /api/v1/reports/send-email`. */
export const sendEmailSchema = Joi.object<SendEmailRequest>({
  reportId: Joi.string().uuid({ version: 'uuidv4' }).required(),
  encryptedPayload: Joi.string().trim().min(1).required(),
  email: Joi.string().trim().email().max(MAX_EMAIL_CHARS).required(),
});
