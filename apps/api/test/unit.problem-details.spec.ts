import {
  BadRequestException,
  HttpException,
  Logger,
  NotFoundException,
  type ArgumentsHost,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { AppException } from '../src/common/errors/app.exception.js';
import { ProblemDetailsFilter } from '../src/common/errors/problem-details.filter.js';

function run(exception: unknown) {
  const headers: Record<string, string> = {};
  let status = 0;
  let body = '';
  let type = '';
  const res = {
    status: (s: number) => ((status = s), res),
    type: (t: string) => ((type = t), res),
    send: (b: string) => ((body = b), res),
    setHeader: (k: string, v: string) => (headers[k] = v),
    getHeader: (k: string) => headers[k],
  };
  const req = { originalUrl: '/api/v1/x?email=a@b.c', id: 'req-12345678' };
  const host = {
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ArgumentsHost;
  new ProblemDetailsFilter().catch(exception, host);
  return { status, type, headers, body: JSON.parse(body) as Record<string, unknown> };
}

describe('ProblemDetailsFilter (ADR-016, RFC 9457)', () => {
  beforeAll(() => Logger.overrideLogger(false));

  it('AppException kataloğa göre eşlenir', () => {
    const r = run(
      new AppException('TRANSACTION_INVALID_TRANSITION', 'NEGOTIATION → PAYMENT_PENDING olmaz'),
    );
    expect(r.status).toBe(409);
    expect(r.type).toBe('application/problem+json');
    expect(r.body).toMatchObject({
      code: 'TRANSACTION_INVALID_TRANSITION',
      status: 409,
      type: 'https://docs.otocheck.example/errors/transaction-invalid-transition',
      detail: 'NEGOTIATION → PAYMENT_PENDING olmaz',
      requestId: 'req-12345678',
    });
  });

  it('instance alanı sorgu dizesini içermez (kişisel veri sızıntısı)', () => {
    expect(run(new NotFoundException()).body.instance).toBe('/api/v1/x');
  });

  it('Nest HTTP hataları katalog koduna dönüşür', () => {
    expect(run(new NotFoundException()).body.code).toBe('NOT_FOUND');
    expect(run(new BadRequestException('Unexpected token')).body).toMatchObject({
      code: 'VALIDATION_FAILED',
      status: 400,
    });
    expect(run(new HttpException('x', 405)).body).toMatchObject({
      code: 'VALIDATION_FAILED',
      status: 400,
    });
  });

  it('rate limit 429 + Retry-After', () => {
    const r = run(new ThrottlerException());
    expect(r.status).toBe(429);
    expect(r.body.code).toBe('RATE_LIMITED');
    expect(r.headers['Retry-After']).toBe('60');
  });

  it('beklenmeyen hata iç ayrıntı sızdırmaz', () => {
    const r = run(new Error('connect ECONNREFUSED postgresql://user:secret@db'));
    expect(r.status).toBe(500);
    expect(r.body.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(r.body)).not.toMatch(/secret|ECONNREFUSED|stack/);
  });

  it('alan hataları errors[] olarak döner', () => {
    const r = run(
      new AppException('VALIDATION_FAILED', undefined, [
        { field: 'price', code: 'TOO_SMALL', message: 'x' },
      ]),
    );
    expect(r.body.errors).toEqual([{ field: 'price', code: 'TOO_SMALL', message: 'x' }]);
  });
});
