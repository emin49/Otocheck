import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { ERROR_CATALOG, errorTypeUri, type ErrorCode, type ProblemDetails } from '@otocheck/shared';
import type { Request, Response } from 'express';
import { AppException } from './app.exception.js';

/** Nest'in kendi HTTP hatalarını katalog kodlarına eşler. */
const STATUS_TO_CODE: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: 'VALIDATION_FAILED',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHENTICATED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'FILE_TOO_LARGE',
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: 'UNSUPPORTED_MEDIA_TYPE',
  [HttpStatus.TOO_MANY_REQUESTS]: 'RATE_LIMITED',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

/**
 * Tüm hataları RFC 9457 Problem Details biçimine çevirir (ADR-016).
 * Beklenmeyen hatalarda yığın izi veya iç mesaj istemciye ASLA dönmez;
 * yalnızca requestId ile loglarda izlenir.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request & { id?: string }>();
    const res = ctx.getResponse<Response>();

    const problem = this.toProblem(exception);
    problem.instance = req.originalUrl?.split('?')[0];
    if (req.id) problem.requestId = String(req.id);

    if (problem.status >= 500) {
      this.logger.error({ err: exception, requestId: problem.requestId }, 'İşlenmeyen hata');
    }
    if (exception instanceof AppException && exception.headers) {
      for (const [k, v] of Object.entries(exception.headers)) res.setHeader(k, v);
    }
    if (problem.code === 'RATE_LIMITED' && !res.getHeader('Retry-After')) {
      res.setHeader('Retry-After', '60');
    }
    res.status(problem.status).type('application/problem+json').send(JSON.stringify(problem));
  }

  private toProblem(exception: unknown): ProblemDetails {
    if (exception instanceof AppException) {
      return this.build(exception.code, exception.detail, exception.errors);
    }
    if (exception instanceof ThrottlerException) {
      return this.build('RATE_LIMITED');
    }
    if (exception instanceof HttpException) {
      const code = STATUS_TO_CODE[exception.getStatus()];
      if (code) return this.build(code);
      // Katalogda karşılığı olmayan 4xx'ler 400 olarak normalize edilir; kod/durum tutarlı kalır.
      if (exception.getStatus() < 500) return this.build('VALIDATION_FAILED');
    }
    return this.build('INTERNAL_ERROR');
  }

  private build(
    code: ErrorCode,
    detail?: string,
    errors?: ProblemDetails['errors'],
  ): ProblemDetails {
    const def = ERROR_CATALOG[code];
    const problem: ProblemDetails = {
      type: errorTypeUri(code),
      title: def.title,
      status: def.status,
      code,
    };
    if (detail) problem.detail = detail;
    if (errors?.length) problem.errors = errors;
    return problem;
  }
}
