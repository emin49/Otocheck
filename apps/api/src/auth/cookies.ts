import type { CookieOptions, Request, Response } from 'express';
import { AUTH_COOKIES, CSRF_HEADER } from '@otocheck/shared';
import { AppException } from '../common/errors/app.exception.js';
import { randomToken } from './crypto.util.js';
import { ACCESS_TOKEN_TTL_SEC } from './token.service.js';

export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Refresh cookie yalnızca auth uçlarına gider. */
export const REFRESH_COOKIE_PATH = '/api/v1/auth';

/**
 * ADR-023: access ve refresh token'ları httpOnly cookie'de (AC-011). CSRF'ye
 * karşı double-submit: okunabilir `otc_csrf` cookie'si ile `x-csrf-token`
 * başlığı eşleşmelidir. SameSite=Lax ek koruma sağlar.
 */
export function setAuthCookies(
  res: Response,
  tokens: { access: string; refresh: string },
  secure: boolean,
): void {
  const base: CookieOptions = { httpOnly: true, secure, sameSite: 'lax' };
  res.cookie(AUTH_COOKIES.access, tokens.access, {
    ...base,
    path: '/',
    maxAge: ACCESS_TOKEN_TTL_SEC * 1000,
  });
  res.cookie(AUTH_COOKIES.refresh, tokens.refresh, {
    ...base,
    path: REFRESH_COOKIE_PATH,
    maxAge: REFRESH_TTL_MS,
  });
  res.cookie(AUTH_COOKIES.csrf, randomToken(), {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: REFRESH_TTL_MS,
  });
}

export function clearAuthCookies(res: Response, secure: boolean): void {
  const base: CookieOptions = { httpOnly: true, secure, sameSite: 'lax' };
  res.clearCookie(AUTH_COOKIES.access, { ...base, path: '/' });
  res.clearCookie(AUTH_COOKIES.refresh, { ...base, path: REFRESH_COOKIE_PATH });
  res.clearCookie(AUTH_COOKIES.csrf, { ...base, httpOnly: false, path: '/' });
}

export function readCookie(req: Request, name: string): string | undefined {
  const v = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

/** Zamanlama sabit karşılaştırma gerekmez (değer gizli değil, saldırgan cookie'yi okuyamaz). */
export function assertCsrf(req: Request): void {
  const cookie = readCookie(req, AUTH_COOKIES.csrf);
  const header = req.headers[CSRF_HEADER];
  if (!cookie || typeof header !== 'string' || header !== cookie) {
    throw new AppException('CSRF_INVALID');
  }
}
