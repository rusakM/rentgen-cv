import { Type, type Schema } from '@google/genai';
import type { GeminiAnalysisOutput } from '@shared/types';
import Joi from 'joi';

/** Structured Output JSON schema enforced on Gemini `gemini-2.5-flash` responses. */
export const GEMINI_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    overallScore: { type: Type.NUMBER },
    categories: {
      type: Type.OBJECT,
      properties: {
        atsReadability: { type: Type.NUMBER },
        impactAndMetrics: { type: Type.NUMBER },
        keywordsMatch: { type: Type.NUMBER, nullable: true },
        structureAndFormatting: { type: Type.NUMBER },
      },
      required: [
        'atsReadability',
        'impactAndMetrics',
        'keywordsMatch',
        'structureAndFormatting',
      ],
    },
    summary: { type: Type.STRING },
    criticalIssues: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    missingKeywords: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    bulletRewrites: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          original: { type: Type.STRING },
          improved: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['original', 'improved', 'reason'],
      },
    },
    actionPlan: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'overallScore',
    'categories',
    'summary',
    'criticalIssues',
    'missingKeywords',
    'bulletRewrites',
    'actionPlan',
  ],
};

/** Runtime Joi validator ensuring parsed Gemini JSON satisfies `GeminiAnalysisOutput`. */
export const geminiAnalysisOutputSchema = Joi.object<GeminiAnalysisOutput>({
  overallScore: Joi.number().min(0).max(100).required(),
  categories: Joi.object({
    atsReadability: Joi.number().min(0).max(100).required(),
    impactAndMetrics: Joi.number().min(0).max(100).required(),
    keywordsMatch: Joi.number().min(0).max(100).allow(null).required(),
    structureAndFormatting: Joi.number().min(0).max(100).required(),
  }).required(),
  summary: Joi.string().trim().min(1).required(),
  criticalIssues: Joi.array().items(Joi.string().trim().min(1)).min(1).required(),
  missingKeywords: Joi.array().items(Joi.string().trim().min(1)).required(),
  bulletRewrites: Joi.array()
    .items(
      Joi.object({
        original: Joi.string().trim().min(1).required(),
        improved: Joi.string().trim().min(1).required(),
        reason: Joi.string().trim().min(1).required(),
      }),
    )
    .min(1)
    .required(),
  actionPlan: Joi.array().items(Joi.string().trim().min(1)).min(1).required(),
});
