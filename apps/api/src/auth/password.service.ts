import { hash, verify } from '@node-rs/argon2';
import { Injectable } from '@nestjs/common';

/** docs/20 §3: Argon2id, m=19456 KiB, t=2, p=1 (OWASP önerisi). `algorithm: 2` = Argon2id. */
const OPTIONS = { algorithm: 2 as const, memoryCost: 19_456, timeCost: 2, parallelism: 1 };

@Injectable()
export class PasswordService {
  private dummyHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return hash(password, OPTIONS);
  }

  async verify(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password);
    } catch {
      return false;
    }
  }

  /**
   * Var olmayan hesapta da aynı maliyette doğrulama yapar; yanıt süresinden
   * hesap varlığı çıkarılamaz (AC-012).
   */
  async verifyDummy(password: string): Promise<false> {
    this.dummyHash ??= this.hash('otocheck-dummy-password-for-timing');
    await this.verify(await this.dummyHash, password);
    return false;
  }
}
