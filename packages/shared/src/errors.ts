/**
 * Hata kodu kataloğu (docs/19-api-specification.md §3.1, ADR-016).
 * API yanıtları RFC 9457 Problem Details + `code` alanı taşır. Web, kullanıcı mesajını
 * `code` üzerinden seçer; `title` varsayılan Türkçe başlıktır.
 */
export const ERROR_CATALOG = {
  VALIDATION_FAILED: { status: 400, title: 'Gönderilen veriler geçersiz' },
  UNAUTHENTICATED: { status: 401, title: 'Oturum açmanız gerekiyor' },
  TOKEN_EXPIRED: { status: 401, title: 'Oturum süresi doldu' },
  SESSION_REVOKED: { status: 401, title: 'Oturum sonlandırıldı' },
  INVALID_CREDENTIALS: { status: 401, title: 'E-posta veya parola hatalı' },
  FORBIDDEN: { status: 403, title: 'Bu işlem için yetkiniz yok' },
  ACCOUNT_NOT_VERIFIED: { status: 403, title: 'Hesabınız henüz doğrulanmadı' },
  ACCOUNT_SUSPENDED: { status: 403, title: 'Hesabınız askıya alındı' },
  ORGANIZATION_NOT_VERIFIED: { status: 403, title: 'Organizasyon henüz doğrulanmadı' },
  CSRF_INVALID: { status: 403, title: 'Güvenlik doğrulaması başarısız' },
  NOT_FOUND: { status: 404, title: 'Kayıt bulunamadı' },
  VERSION_CONFLICT: { status: 409, title: 'Kayıt başka biri tarafından değiştirildi' },
  LISTING_INVALID_TRANSITION: { status: 409, title: 'Geçersiz ilan durum geçişi' },
  LISTING_INCOMPLETE: { status: 409, title: 'İlan bilgileri eksik' },
  LISTING_NOT_EDITABLE: { status: 409, title: 'İlan bu durumda düzenlenemez' },
  LISTING_IMAGE_LIMIT: { status: 409, title: 'İlan için en fazla 30 fotoğraf yüklenebilir' },
  LISTING_HAS_OPEN_TRANSACTION: { status: 409, title: 'İlanın açık bir işlemi var' },
  LISTING_NOT_ACCEPTING_OFFERS: { status: 409, title: 'İlan teklif kabul etmiyor' },
  TRANSACTION_INVALID_TRANSITION: { status: 409, title: 'Geçersiz durum geçişi' },
  TRANSACTION_CHECKLIST_INCOMPLETE: { status: 409, title: 'Kontrol listesi tamamlanmadı' },
  TRANSACTION_TERMINAL: { status: 409, title: 'İşlem kapanmış' },
  TRANSACTION_ALREADY_OPEN: { status: 409, title: 'Bu ilan için açık bir işleminiz var' },
  OFFER_NOT_PENDING: { status: 409, title: 'Teklif artık beklemede değil' },
  OFFER_PENDING_EXISTS: { status: 409, title: 'Bekleyen bir teklif zaten var' },
  OFFER_SELF_NOT_ALLOWED: { status: 409, title: 'Kendi ilanınıza teklif veremezsiniz' },
  OFFER_EXPIRED: { status: 409, title: 'Teklifin süresi doldu' },
  DOCUMENT_NOT_CLEAN: { status: 409, title: 'Belge güvenlik taramasından geçmedi' },
  DOCUMENT_SENSITIVE_PUBLIC: { status: 409, title: 'Hassas belge herkese açık yapılamaz' },
  IDEMPOTENCY_KEY_REUSED: { status: 409, title: 'Bu istek anahtarı farklı bir istekle kullanıldı' },
  EMAIL_ALREADY_REGISTERED: { status: 409, title: 'Kayıt tamamlanamadı' },
  ORGANIZATION_ALREADY_EXISTS: {
    status: 409,
    title: 'Bu vergi numarasıyla kayıtlı bir organizasyon var',
  },
  MEMBER_ALREADY_EXISTS: { status: 409, title: 'Bu kişi zaten organizasyon üyesi' },
  LAST_ADMIN: { status: 409, title: 'Organizasyonun son yöneticisi çıkarılamaz' },
  FILE_TOO_LARGE: { status: 413, title: 'Dosya çok büyük' },
  UNSUPPORTED_MEDIA_TYPE: { status: 415, title: 'Desteklenmeyen dosya türü' },
  VALUATION_INSUFFICIENT_DATA: { status: 422, title: 'Değerleme için yeterli veri yok' },
  RATE_LIMITED: { status: 429, title: 'Çok fazla istek gönderildi' },
  INTERNAL_ERROR: { status: 500, title: 'Beklenmeyen bir hata oluştu' },
  FEATURE_DISABLED: { status: 503, title: 'Bu özellik şu anda kullanılamıyor' },
  SERVICE_UNAVAILABLE: { status: 503, title: 'Servis geçici olarak kullanılamıyor' },
} as const satisfies Record<string, { status: number; title: string }>;

export type ErrorCode = keyof typeof ERROR_CATALOG;

export const ERROR_TYPE_BASE = 'https://docs.otocheck.example/errors/';

export function errorTypeUri(code: ErrorCode): string {
  return ERROR_TYPE_BASE + code.toLowerCase().replaceAll('_', '-');
}

export interface FieldError {
  field: string;
  code: string;
  message: string;
}

/** RFC 9457 Problem Details gövdesi (OTOCHECK uzantılarıyla). */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  code: ErrorCode;
  detail?: string;
  instance?: string;
  requestId?: string;
  errors?: FieldError[];
}

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && Object.hasOwn(ERROR_CATALOG, value);
}
