import { type PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
import { AppException } from '../errors/app.exception.js';

/** İstek gövdesi/sorgu doğrulaması; hatalar alan bazlı VALIDATION_FAILED döner. */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw new AppException(
      'VALIDATION_FAILED',
      undefined,
      result.error.issues.map((i) => ({
        field: i.path.join('.') || '(root)',
        code: i.code.toUpperCase(),
        message: i.message,
      })),
    );
  }
}
