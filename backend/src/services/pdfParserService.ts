import { ErrorCode } from '@shared/enums';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { HttpStatus } from '../core/enums.js';
import { AppError } from '../core/errors.js';

const PDF_MAGIC_HEADER = '%PDF-';
const MIN_PARSABLE_CHARS = 100;
const MIN_PARSABLE_WORDS = 15;
const MAX_CV_CHARS = 25_000;

/** Extracted text and structural metrics produced from an uploaded PDF buffer. */
export interface ParsedPdfResult {
  text: string;
  pageCount: number;
  charCount: number;
  wordCount: number;
}

/** Injectable PDF text extraction function (defaults to `pdf-parse/lib/pdf-parse.js`). */
export type PdfTextExtractor = (buffer: Buffer) => Promise<{ numpages: number; text: string }>;

/** In-memory PDF parser with magic-byte validation and ATS readability thresholds. */
export interface PdfParserService {
  parse(buffer: Buffer): Promise<ParsedPdfResult>;
}

/** Verifies the ASCII `%PDF-` magic header on an uploaded in-memory buffer. */
export function hasPdfMagicBytes(buffer: Buffer): boolean {
  return buffer.length >= PDF_MAGIC_HEADER.length && buffer.subarray(0, PDF_MAGIC_HEADER.length).toString('ascii') === PDF_MAGIC_HEADER;
}

function normalizeWhitespace(rawText: string): string {
  return rawText.replace(/\s+/g, ' ').trim();
}

function countWords(cleanedText: string): number {
  return cleanedText === '' ? 0 : cleanedText.split(' ').length;
}

async function parsePdfBuffer(extractPdf: PdfTextExtractor, buffer: Buffer): Promise<ParsedPdfResult> {
  if (!hasPdfMagicBytes(buffer)) {
    throw new AppError(ErrorCode.INVALID_FILE_FORMAT, HttpStatus.BAD_REQUEST, 'File must be a valid PDF');
  }

  let rawResult: { numpages: number; text: string };
  try {
    rawResult = await extractPdf(buffer);
  } catch {
    throw new AppError(ErrorCode.CORRUPTED_OR_ENCRYPTED_PDF, HttpStatus.UNPROCESSABLE_ENTITY, 'PDF file is corrupted or password-protected');
  }

  const cleanedText = normalizeWhitespace(rawResult.text);
  const wordCount = countWords(cleanedText);

  if (cleanedText.length < MIN_PARSABLE_CHARS || wordCount < MIN_PARSABLE_WORDS) {
    throw new AppError(ErrorCode.UNPARSABLE_PDF, HttpStatus.UNPROCESSABLE_ENTITY, 'PDF does not contain enough extractable text for ATS parsing', {
      extractedChars: cleanedText.length,
    });
  }

  if (cleanedText.length > MAX_CV_CHARS) {
    throw new AppError(ErrorCode.CV_TOO_LONG, HttpStatus.UNPROCESSABLE_ENTITY, 'Extracted CV text exceeds the maximum allowed length', {
      extractedChars: cleanedText.length,
      maxChars: MAX_CV_CHARS,
    });
  }

  return {
    text: cleanedText,
    pageCount: rawResult.numpages,
    charCount: cleanedText.length,
    wordCount,
  };
}

/** Creates a `PdfParserService` enforcing magic bytes, readable text thresholds, and length caps. */
export function createPdfParserService(extractPdf: PdfTextExtractor = pdfParse): PdfParserService {
  return {
    parse: (buffer: Buffer): Promise<ParsedPdfResult> => parsePdfBuffer(extractPdf, buffer),
  };
}
