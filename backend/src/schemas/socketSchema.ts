import type { AnalysisJoinPayload } from '@shared/types';
import Joi from 'joi';

/** Joi validator for incoming `analysis:join` WebSocket payloads. */
export const analysisJoinSchema = Joi.object<AnalysisJoinPayload>({
  reportId: Joi.string().guid({ version: 'uuidv4' }).required(),
});
