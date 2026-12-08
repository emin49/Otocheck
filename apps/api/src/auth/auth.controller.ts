import { Body, Controller, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  AUTH_COOKIES,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  tokenSchema,
  type LoginInput,
  type RegisterInput,
} from '@otocheck/shared';
import { APP_ENV, type AppEnv } from '../config/config.module.js';
import { Authenticated, Public } from '../common/auth/policy.decorators.js';
import { AppException } from '../common/errors/app.exception.js';
import { ZodValidationPipe } from '../common/validation/zod.pipe.js';
import { AuthService } from './auth.service.js';
import { assertCsrf, clearAuthCookies, readCookie, setAuthCookies } from './cookies.js';
import { clientInfo, CurrentUser, type RequestUser } from './request-user.js';

/**
 * Uç bazlı sıkı limitler (docs/19 §4, NFR-030). Test ortamında, global limitte
 * olduğu gibi gevşetilir; aksi halde tek IP'den koşan testler birbirini engeller.
 */
const limit = (n: number) => () => (process.env.APP_ENV === 'test' ? 1_000 : n);
const STRICT = { default: { limit: limit(10), ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  @Post('register')
  @Public()
  @HttpCode(202)
  @Throttle(STRICT)
  @ApiOperation({
    summary: 'Kayıt (FR-001). Yanıt, e-postanın kayıtlı olup olmadığını açığa vurmaz.',
  })
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
    @Req() req: Request,
  ): Promise<{ status: 'accepted' }> {
    await this.auth.register(body, clientInfo(req));
    return { status: 'accepted' };
  }

  @Post('email/verify')
  @Public()
  @HttpCode(204)
  @Throttle(STRICT)
  @ApiOperation({ summary: 'E-posta doğrulama (FR-002)' })
  async verifyEmail(
    @Body(new ZodValidationPipe(tokenSchema)) body: { token: string },
    @Req() req: Request,
  ): Promise<void> {
    await this.auth.verifyEmail(body.token, clientInfo(req));
  }

  @Post('email/resend')
  @Authenticated()
  @HttpCode(204)
  @Throttle({ default: { limit: limit(3), ttl: 60 * 60_000 } })
  @ApiOperation({ summary: 'Doğrulama e-postasını yeniden gönder (FR-002)' })
  async resend(@CurrentUser() user: RequestUser): Promise<void> {
    await this.auth.resendVerification(user.userId);
  }

  @Post('login')
  @Public()
  @HttpCode(200)
  @Throttle(STRICT)
  @ApiOperation({ summary: "Giriş (FR-004). Token'lar httpOnly cookie olarak döner." })
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ userId: string }> {
    const tokens = await this.auth.login(body, clientInfo(req));
    setAuthCookies(res, tokens, this.env.COOKIE_SECURE);
    return { userId: tokens.userId };
  }

  /** Refresh cookie ile çalışır; access token süresi dolmuş olabileceği için @Public + CSRF. */
  @Post('refresh')
  @Public()
  @HttpCode(200)
  @ApiOperation({ summary: 'Oturum yenileme (NFR-032), refresh rotasyonu' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ userId: string }> {
    assertCsrf(req);
    const token = readCookie(req, AUTH_COOKIES.refresh);
    if (!token) throw new AppException('UNAUTHENTICATED');
    try {
      const tokens = await this.auth.refresh(token, clientInfo(req));
      setAuthCookies(res, tokens, this.env.COOKIE_SECURE);
      return { userId: tokens.userId };
    } catch (err) {
      clearAuthCookies(res, this.env.COOKIE_SECURE);
      throw err;
    }
  }

  @Post('logout')
  @Public()
  @HttpCode(204)
  @ApiOperation({ summary: 'Çıkış (FR-005)' })
  async logout(
    @Req() req: Request & { user?: RequestUser },
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    assertCsrf(req);
    await this.auth.logout(readCookie(req, AUTH_COOKIES.refresh), req.user?.sessionFamilyId);
    clearAuthCookies(res, this.env.COOKIE_SECURE);
  }

  @Post('password/forgot')
  @Public()
  @HttpCode(202)
  @Throttle({ default: { limit: limit(5), ttl: 60 * 60_000 } })
  @ApiOperation({ summary: 'Parola sıfırlama isteği (FR-006). Her zaman 202.' })
  async forgot(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: { email: string },
    @Req() req: Request,
  ): Promise<{ status: 'accepted' }> {
    await this.auth.forgotPassword(body.email, clientInfo(req));
    return { status: 'accepted' };
  }

  @Post('password/reset')
  @Public()
  @HttpCode(204)
  @Throttle(STRICT)
  @ApiOperation({ summary: 'Yeni parola belirleme (FR-006). Tüm oturumlar kapanır.' })
  async reset(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: { token: string; newPassword: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.resetPassword(body.token, body.newPassword, clientInfo(req));
    clearAuthCookies(res, this.env.COOKIE_SECURE);
  }
}
