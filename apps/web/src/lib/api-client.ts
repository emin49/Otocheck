import { AUTH_COOKIES, CSRF_HEADER, type ProblemDetails } from '@otocheck/shared';

/**
 * Tarayıcı tarafı API istemcisi (ADR-020/023). İstekler aynı origin'deki
 * /api/v1'e gider; token'lar httpOnly cookie'dedir ve JS tarafından okunmaz.
 * Durum değiştiren isteklere CSRF başlığı eklenir; süresi dolan access token
 * için bir kez sessizce /auth/refresh denenir.
 */
export type ApiResult<T> =
  { ok: true; status: number; data: T } | { ok: false; status: number; problem: ProblemDetails };

const SAFE = new Set(['GET', 'HEAD']);

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  for (const part of document.cookie.split('; ')) {
    const i = part.indexOf('=');
    if (part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return undefined;
}

export interface ApiOptions {
  /** İyimser kilit: kaynağın bilinen sürümü (If-Match). Uyuşmazlıkta 409 VERSION_CONFLICT. */
  ifMatch?: number;
}

async function raw(
  method: string,
  path: string,
  body?: unknown,
  opts: ApiOptions = {},
): Promise<Response> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (opts.ifMatch !== undefined) headers['if-match'] = `"${opts.ifMatch}"`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (!SAFE.has(method)) {
    const csrf = readCookie(AUTH_COOKIES.csrf);
    if (csrf) headers[CSRF_HEADER] = csrf;
  }
  return fetch(`/api/v1${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
    cache: 'no-store',
  });
}

async function toResult<T>(res: Response): Promise<ApiResult<T>> {
  const text = await res.text();
  const json: unknown = text ? JSON.parse(text) : undefined;
  if (res.ok) return { ok: true, status: res.status, data: json as T };
  const problem =
    json && typeof json === 'object' && 'code' in json
      ? (json as ProblemDetails)
      : ({
          type: 'about:blank',
          title: 'Beklenmeyen bir hata oluştu',
          status: res.status,
          code: 'INTERNAL_ERROR',
        } as ProblemDetails);
  return { ok: false, status: res.status, problem };
}

let refreshing: Promise<boolean> | null = null;

/** Eşzamanlı istekler tek bir refresh çağrısını paylaşır (rotasyon yarışını önler). */
export function refreshSession(): Promise<boolean> {
  refreshing ??= raw('POST', '/auth/refresh')
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function api<T>(
  method: string,
  path: string,
  body?: unknown,
  opts?: ApiOptions,
): Promise<ApiResult<T>> {
  let res = await raw(method, path, body, opts);
  const isAuthCall = path.startsWith('/auth/');
  if (res.status === 401 && !isAuthCall && readCookie(AUTH_COOKIES.csrf)) {
    // Oturum izi var (CSRF cookie'si 30 gün yaşar): access token'ı yenilemeyi dene.
    if (await refreshSession()) res = await raw(method, path, body, opts);
  }
  return toResult<T>(res);
}

/** Problem Details'ten alan bazlı hata haritası. */
export function fieldErrors(problem: ProblemDetails): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of problem.errors ?? []) out[e.field] ??= e.message;
  return out;
}

export function problemMessage(problem: ProblemDetails): string {
  return problem.detail ?? problem.title;
}

/** Giriş sonrası dönülecek adres yalnızca site içi yol olabilir (açık yönlendirme önlemi). */
export function safeReturnTo(value: string | undefined | null, fallback = '/hesap'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return fallback;
  }
  return value;
}

export const AUTH_CHANGED_EVENT = 'otocheck:auth-changed';
export function notifyAuthChanged(): void {
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}
