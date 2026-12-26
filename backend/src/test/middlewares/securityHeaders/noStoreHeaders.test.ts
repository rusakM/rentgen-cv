import express, { type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import { noStoreHeaders } from '../../../middlewares/securityHeaders.js';

function sendOk(_req: Request, res: Response): void {
  res.status(HttpStatus.OK).json({ ok: true });
}

describe('noStoreHeaders middleware', () => {
  it('sets strict no-store cache headers to prevent persisting sensitive payloads', async () => {
    const app = express();
    app.get('/sensitive', noStoreHeaders, sendOk);

    const response = await request(app).get('/sensitive');

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.headers['cache-control']).toBe('no-store, no-cache, must-revalidate, private');
    expect(response.headers.pragma).toBe('no-cache');
    expect(response.headers.expires).toBe('0');
  });
});
