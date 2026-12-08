import { Inject, Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { APP_ENV, type AppEnv } from '../config/config.module.js';

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
}

/**
 * E-posta gönderimi. `memory` taşıyıcısı yalnızca testler içindir (env şeması
 * üretimde reddeder). Gönderim hatası isteği düşürmez; loglanır.
 * Bilinen eksik: outbox + kuyruk üzerinden yeniden deneme (faz raporu).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter?: Transporter;
  /** Yalnızca MAIL_TRANSPORT=memory iken dolar. */
  readonly outbox: OutgoingMail[] = [];

  constructor(@Inject(APP_ENV) private readonly env: AppEnv) {
    if (env.MAIL_TRANSPORT === 'smtp') this.transporter = nodemailer.createTransport(env.SMTP_URL);
  }

  async send(mail: OutgoingMail): Promise<void> {
    if (!this.transporter) {
      this.outbox.push(mail);
      return;
    }
    try {
      await this.transporter.sendMail({ from: this.env.MAIL_FROM, ...mail });
    } catch (err) {
      // Alıcı adresi loglanmaz (kişisel veri).
      this.logger.error(
        { err: (err as Error).message, subject: mail.subject },
        'E-posta gönderilemedi',
      );
    }
  }
}
