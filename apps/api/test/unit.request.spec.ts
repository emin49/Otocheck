import { z } from 'zod';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppException } from '../src/common/errors/app.exception.js';
import { resolveRequestId } from '../src/common/request/request-id.js';
import { ZodValidationPipe } from '../src/common/validation/zod.pipe.js';

describe('resolveRequestId', () => {
  const call = (header?: string) => {
    const set: Record<string, string> = {};
    const id = resolveRequestId(
      { headers: header ? { 'x-request-id': header } : {} } as IncomingMessage,
      { setHeader: (k: string, v: string) => (set[k] = v) } as unknown as ServerResponse,
    );
    return { id, header: set['X-Request-Id'] };
  };

  it('güvenli gelen kimliği korur', () => {
    expect(call('abc-1234_XYZ').id).toBe('abc-1234_XYZ');
  });

  it('log enjeksiyonu içeren kimliği reddeder ve UUID üretir', () => {
    const r = call('x\n{"level":"fatal"}');
    expect(r.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(r.header).toBe(r.id);
  });
});

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(z.object({ price: z.number().positive() }));

  it('geçerli veriyi döndürür', () => {
    expect(pipe.transform({ price: 10 })).toEqual({ price: 10 });
  });

  it('alan bazlı VALIDATION_FAILED fırlatır', () => {
    try {
      pipe.transform({ price: -1 });
      throw new Error('beklenmedi');
    } catch (e) {
      expect(e).toBeInstanceOf(AppException);
      expect((e as AppException).code).toBe('VALIDATION_FAILED');
      expect((e as AppException).errors?.[0]?.field).toBe('price');
    }
  });
});
