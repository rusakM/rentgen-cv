import { ErrorCode } from '@shared/enums';
import type { NextFunction, Request, Response } from 'express';
import multer, { type FileFilterCallback } from 'multer';
import { HttpStatus } from '../core/enums.js';
import { AppError } from '../core/errors.js';
import { hasPdfMagicBytes } from '../services/pdfParserService.js';

const MAX_PDF_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PDF_MIME = 'application/pdf';

function validatePdfMimeType(req: Request, file: Express.Multer.File, callback: FileFilterCallback): void {
  void req;

  if (file.mimetype !== ALLOWED_PDF_MIME) {
    callback(new AppError(ErrorCode.INVALID_FILE_FORMAT, HttpStatus.BAD_REQUEST, 'Uploaded file must be a PDF document'));
    return;
  }

  callback(null, true);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_FILE_BYTES,
    files: 1,
  },
  fileFilter: validatePdfMimeType,
});

const singleCvUpload = upload.single('cvFile');

/** Express middleware buffering a single `cvFile` PDF upload in RAM up to 5 MB. */
export function pdfUploadMiddleware(req: Request, res: Response, next: NextFunction): void {
  singleCvUpload(req, res, next);
}

/** Verifies presence of non-empty in-memory `cvFile` buffer starting with `%PDF-`. */
export function requireValidPdfBuffer(req: Request, _res: Response, next: NextFunction): void {
  const uploadedFile = req.file;
  if (!uploadedFile || !Buffer.isBuffer(uploadedFile.buffer) || uploadedFile.buffer.length === 0) {
    return next(new AppError(ErrorCode.VALIDATION_ERROR, HttpStatus.BAD_REQUEST, 'CV PDF file is required'));
  }

  if (!hasPdfMagicBytes(uploadedFile.buffer)) {
    req.file = undefined;
    return next(new AppError(ErrorCode.INVALID_FILE_FORMAT, HttpStatus.BAD_REQUEST, 'File must be a valid PDF'));
  }

  next();
}
