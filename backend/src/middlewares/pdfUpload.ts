import type { NextFunction, Request, Response } from 'express';
import multer, { type FileFilterCallback } from 'multer';
import { AppError } from '../core/errors.js';

const MAX_PDF_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PDF_MIME = 'application/pdf';

function validatePdfMimeType(
  req: Request,
  file: Express.Multer.File,
  callback: FileFilterCallback,
): void {
  void req;

  if (file.mimetype !== ALLOWED_PDF_MIME) {
    callback(new AppError('INVALID_FILE_FORMAT', 400, 'Uploaded file must be a PDF document'));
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
