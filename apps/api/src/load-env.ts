import fs from 'node:fs';
import path from 'node:path';

/**
 * Yerel geliştirmede depo kökündeki `.env` dosyasını yükler. Üretimde ortam
 * değişkenleri platform tarafından verilir; dosya okunmaz. Zaten tanımlı
 * değişkenlerin üzerine yazılmaz.
 */
export function loadLocalEnv(): void {
  if (process.env.NODE_ENV === 'production') return;
  const file = path.resolve(import.meta.dirname, '../../../.env');
  if (fs.existsSync(file)) process.loadEnvFile(file);
}
