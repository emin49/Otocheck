import type { NextConfig } from 'next';

const apiInternalUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';
const isDev = process.env.NODE_ENV !== 'production';
// Fotoğraflar tarayıcıdan doğrudan depolamaya (presigned PUT) yüklenir (ADR-017);
// CSP bu origin'e bağlantıya izin vermeli. Değer derleme anında sabitlenir.
const storageOrigin = new URL(
  process.env.S3_PUBLIC_ENDPOINT || process.env.S3_ENDPOINT || 'http://localhost:8333',
).origin;

/**
 * Güvenlik başlıkları (docs/20 §11). Next.js satır içi betikleri nedeniyle
 * script-src için 'unsafe-inline' gerekiyor; nonce tabanlı CSP E-00 kapsamında
 * (middleware) sıkılaştırılacak — faz raporunda açık konu olarak kayıtlı.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${storageOrigin}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@otocheck/ui'],
  // ADR-020: tarayıcı API'ye aynı origin üzerinden erişir. Üretimde /api yönlendirmesini
  // önündeki ters proxy yapar; bu rewrite geliştirme/E2E kolaylığıdır ve hedef adres
  // `next build` anında sabitlenir (API_INTERNAL_URL çalışma zamanında değiştirilemez).
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${apiInternalUrl}/api/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default config;
