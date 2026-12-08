import type { NestExpressApplication } from '@nestjs/platform-express';
import { isValidVkn } from '@otocheck/shared';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { MailService } from '../../src/mail/mail.service.js';

export const PASSWORD = 'test_only_pw_correct';
let seq = 0;

export function uniqueEmail(prefix = 'kullanici'): string {
  seq += 1;
  return `${prefix}${Date.now()}${seq}@ornek.test`;
}

/** Kontrol hanesi geçerli, rastgele kurgusal VKN (gerçek bir kuruma ait olması amaçlanmaz). */
export function fakeVkn(): string {
  for (;;) {
    const base = String(Math.floor(Math.random() * 1e9)).padStart(9, '1');
    for (let d = 0; d < 10; d++) if (isValidVkn(base + d)) return base + d;
  }
}

export function tokenFrom(text: string): string {
  const m = /token=([A-Za-z0-9_-]+)/.exec(text);
  if (!m) throw new Error('Bağlantıda token yok');
  return m[1]!;
}

export function lastMailTo(app: NestExpressApplication, email: string) {
  const m = [...app.get(MailService).outbox].reverse().find((x) => x.to === email);
  if (!m) throw new Error(`E-posta bulunamadı: ${email}`);
  return m;
}

export function csrfOf(res: request.Response): string {
  const c = ([] as string[])
    .concat(res.headers['set-cookie'] ?? [])
    .find((x) => x.startsWith('otc_csrf='));
  if (!c) throw new Error('CSRF cookie yok');
  return c.split(';')[0]!.slice('otc_csrf='.length);
}

export interface SignedIn {
  agent: TestAgent;
  csrf: string;
  email: string;
  userId: string;
}

export async function signUp(
  app: NestExpressApplication,
  opts: { email?: string; accountType?: 'INDIVIDUAL' | 'CORPORATE'; verify?: boolean } = {},
): Promise<SignedIn> {
  const email = opts.email ?? uniqueEmail();
  await request(app.getHttpServer())
    .post('/api/v1/auth/register')
    .send({
      accountType: opts.accountType ?? 'INDIVIDUAL',
      email,
      password: PASSWORD,
      firstName: 'Deneme',
      lastName: 'Kullanıcı',
      consents: { kvkkNotice: true, termsOfUse: true },
    })
    .expect(202);
  if (opts.verify !== false) {
    await request(app.getHttpServer())
      .post('/api/v1/auth/email/verify')
      .send({ token: tokenFrom(lastMailTo(app, email).text) })
      .expect(204);
  }
  const agent = request.agent(app.getHttpServer());
  const res = await agent
    .post('/api/v1/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  return { agent, csrf: csrfOf(res), email, userId: res.body.userId as string };
}
