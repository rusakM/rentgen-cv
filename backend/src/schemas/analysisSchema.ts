import { ReportLanguage, TargetMarket } from '@shared/enums';
import Joi from 'joi';
import type { AnalyzeFormBody } from '../models/analysis.js';

const MAX_JOB_DESCRIPTION_CHARS = 10_000;
const MAX_SOCKET_ID_CHARS = 128;

/** Joi validation schema for `POST /api/v1/analyze` multipart form fields. */
export const analyzeBodySchema = Joi.object<AnalyzeFormBody>({
  targetMarket: Joi.string().valid(...Object.values(TargetMarket)).required(),
  language: Joi.string().valid(...Object.values(ReportLanguage)).required(),
  jobDescription: Joi.string().trim().max(MAX_JOB_DESCRIPTION_CHARS).allow('').optional(),
  socketId: Joi.string().trim().min(1).max(MAX_SOCKET_ID_CHARS).required(),
});
