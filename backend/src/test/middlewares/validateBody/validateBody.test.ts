import { ErrorCode } from '@shared/enums';
import express, { type Request, type Response } from 'express';
import Joi from 'joi';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';
import { createValidateBodyMiddleware } from '../../../middlewares/validateBody.js';

const testSchema = Joi.object({
  reportId: Joi.string().uuid({ version: 'uuidv4' }).required(),
});

function echoBody(req: Request, res: Response): void {
  res.status(HttpStatus.OK).json(req.body);
}

describe('validateBody middleware', () => {
  it('strips unknown properties on valid body and rejects invalid payloads with 400 VALIDATION_ERROR', async () => {
    const app = express();
    app.use(express.json());
    app.post('/validate', createValidateBodyMiddleware(testSchema), echoBody);
    app.use(errorHandler);

    const validRes = await request(app).post('/validate').send({
      reportId: '11111111-1111-4111-8111-111111111111',
      injectedField: 'malicious',
    });
    expect(validRes.status).toBe(HttpStatus.OK);
    expect(validRes.body).toEqual({ reportId: '11111111-1111-4111-8111-111111111111' });

    const invalidRes = await request(app).post('/validate').send({ reportId: 'invalid-uuid' });
    expect(invalidRes.status).toBe(HttpStatus.BAD_REQUEST);
    expect(invalidRes.body.code).toBe(ErrorCode.VALIDATION_ERROR);
  });
});
