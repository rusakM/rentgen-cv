import { ErrorCode } from '@shared/enums';
import express, { type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';
import { requireJsonContentType } from '../../../middlewares/requireJsonContentType.js';

function sendAccepted(_req: Request, res: Response): void {
  res.status(HttpStatus.OK).json({ accepted: true });
}

describe('requireJsonContentType middleware', () => {
  it('allows application/json and rejects non-JSON Content-Type with 415 VALIDATION_ERROR', async () => {
    const app = express();
    app.post('/json-only', requireJsonContentType, express.json(), sendAccepted);
    app.use(errorHandler);

    const validRes = await request(app).post('/json-only').set('Content-Type', 'application/json').send({ ok: true });
    expect(validRes.status).toBe(HttpStatus.OK);

    const formRes = await request(app).post('/json-only').set('Content-Type', 'application/x-www-form-urlencoded').send('a=1');
    expect(formRes.status).toBe(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    expect(formRes.body.code).toBe(ErrorCode.VALIDATION_ERROR);
  });
});
