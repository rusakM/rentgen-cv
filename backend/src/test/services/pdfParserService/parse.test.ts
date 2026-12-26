import { ErrorCode } from '@shared/enums';
import { describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import { AppError } from '../../../core/errors.js';
import { createPdfParserService, type PdfTextExtractor } from '../../../services/pdfParserService.js';

async function captureAppError(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    if (error instanceof AppError) {
      return error;
    }
  }
  throw new Error('Expected promise to reject with AppError');
}

describe('PdfParserService.parse', () => {
  it('normalizes whitespace and returns text, pageCount, charCount, and wordCount for a readable PDF', async () => {
    const extractPdf = vi.fn<PdfTextExtractor>().mockResolvedValue({
      numpages: 2,
      text: '  Jan   Kowalski \n Senior TypeScript Engineer with 6 years experience building scalable APIs, Docker services, and Postgres backends.  ',
    });
    const parser = createPdfParserService(extractPdf);
    const pdfBuffer = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj');

    const result = await parser.parse(pdfBuffer);

    expect(extractPdf).toHaveBeenCalledTimes(1);
    expect(extractPdf).toHaveBeenCalledWith(pdfBuffer);
    expect(result).toEqual({
      text: 'Jan Kowalski Senior TypeScript Engineer with 6 years experience building scalable APIs, Docker services, and Postgres backends.',
      pageCount: 2,
      charCount: 127,
      wordCount: 17,
    });
  });

  it('throws INVALID_FILE_FORMAT before invoking extractor when magic bytes are not %PDF-', async () => {
    const extractPdf = vi.fn<PdfTextExtractor>();
    const parser = createPdfParserService(extractPdf);

    for (const sample of [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]), Buffer.from('Not a PDF file at all'), Buffer.from('%PDF')]) {
      const error = await captureAppError(parser.parse(sample));
      expect(error.code).toBe(ErrorCode.INVALID_FILE_FORMAT);
      expect(error.statusCode).toBe(HttpStatus.BAD_REQUEST);
    }

    expect(extractPdf).not.toHaveBeenCalled();
  });

  it('throws CORRUPTED_OR_ENCRYPTED_PDF when the underlying PDF extractor fails', async () => {
    const extractPdf = vi.fn<PdfTextExtractor>().mockRejectedValue(new Error('Password required'));
    const error = await captureAppError(createPdfParserService(extractPdf).parse(Buffer.from('%PDF-1.5\ncorrupted-bytes')));

    expect(error.code).toBe(ErrorCode.CORRUPTED_OR_ENCRYPTED_PDF);
    expect(error.statusCode).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('throws UNPARSABLE_PDF when extracted text has fewer than 100 chars or fewer than 15 words', async () => {
    const shortCharsButEnoughWords = 'word '.repeat(18).trim();
    const enoughCharsButFewWords = 'LongUnbrokenString'.repeat(7);

    for (const rawText of [shortCharsButEnoughWords, enoughCharsButFewWords]) {
      const extractPdf = vi.fn<PdfTextExtractor>().mockResolvedValue({ numpages: 1, text: rawText });
      const error = await captureAppError(createPdfParserService(extractPdf).parse(Buffer.from('%PDF-1.4\nempty-scan')));
      expect(error.code).toBe(ErrorCode.UNPARSABLE_PDF);
      expect(error.statusCode).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(error.meta).toEqual({ extractedChars: rawText.length });
    }
  });

  it('throws CV_TOO_LONG when normalized text exceeds 25000 characters', async () => {
    const oversizedText = 'Experienced backend developer building services. '.repeat(550).trim();
    const extractPdf = vi.fn<PdfTextExtractor>().mockResolvedValue({ numpages: 12, text: oversizedText });
    const error = await captureAppError(createPdfParserService(extractPdf).parse(Buffer.from('%PDF-1.7\nlong-cv')));

    expect(error.code).toBe(ErrorCode.CV_TOO_LONG);
    expect(error.statusCode).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(error.meta).toEqual({ extractedChars: oversizedText.length, maxChars: 25000 });
  });
});
