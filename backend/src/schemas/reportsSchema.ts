import type { UnlockReportRequest } from '@shared/types';
import Joi from 'joi';

/** Joi validation schema shared by report unlock and PDF export endpoints. */
export const reportAccessSchema = Joi.object<UnlockReportRequest>({
  reportId: Joi.string().uuid({ version: 'uuidv4' }).required(),
  encryptedPayload: Joi.string().trim().min(1).required(),
});
