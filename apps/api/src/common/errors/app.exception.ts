import { ERROR_CATALOG, type ErrorCode, type FieldError } from '@otocheck/shared';

/**
 * Uygulama hatası. Kataloğdaki kod HTTP durumunu ve varsayılan başlığı belirler
 * (docs/19 §3.1, ADR-016). `detail` kullanıcıya gösterilebilir; iç ayrıntı içermemeli.
 */
export class AppException extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    readonly detail?: string,
    readonly errors?: FieldError[],
    readonly headers?: Record<string, string>,
  ) {
    super(detail ?? ERROR_CATALOG[code].title);
    this.name = 'AppException';
    this.status = ERROR_CATALOG[code].status;
  }
}
