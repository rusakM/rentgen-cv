import type { Schema } from '@google/genai';
import type { ReportLanguage, TargetMarket } from '@shared/enums';
import type { GeminiAnalysisOutput } from '@shared/types';

/** Input payload passed to `GeminiAnalyzerService.analyze`. */
export interface AnalyzeCvInput {
  cvText: string;
  targetMarket: TargetMarket;
  language: ReportLanguage;
  jobDescription?: string;
}

/** Normalized request parameters passed to the injectable Gemini generator. */
export interface GeminiCallRequest {
  model: string;
  systemInstruction: string;
  contents: string;
  temperature: number;
  responseMimeType: 'application/json';
  responseSchema: Schema;
  abortSignal: AbortSignal;
}

/** Injectable SDK call abstraction enabling deterministic mocked unit tests. */
export type GenerateGeminiContent = (request: GeminiCallRequest) => Promise<string | undefined>;

/** Optional dependencies injected into `createGeminiAnalyzerService`. */
export interface GeminiAnalyzerServiceDeps {
  apiKey?: string;
  generateContent?: GenerateGeminiContent;
  timeoutMs?: number;
}

/** Deterministic ATS CV analyzer powered by Gemini Structured Output. */
export interface GeminiAnalyzerService {
  analyze(input: AnalyzeCvInput): Promise<GeminiAnalysisOutput>;
}
