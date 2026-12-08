/**
 * Türkçe arayüz metinleri. MVP tek dil (tr-TR); metinler bileşenlere gömülmez,
 * buradan okunur — ileride i18n kütüphanesine geçişi kolaylaştırır.
 */
export const tr = {
  brand: 'OTOCHECK',
  tagline: 'Araç alım-satım sürecini uçtan uca, belgeli ve izlenebilir yönetin.',
  nav: { home: 'Ana sayfa', status: 'Sistem durumu' },
  devBanner:
    'Platform geliştirme aşamasındadır. Bu ortamdaki veriler gerçek değildir; işlem yapılamaz.',
  home: {
    title: 'Araç alım-satımında güvenilir işlem dosyası',
    intro:
      'OTOCHECK; ilan, teklif, ekspertiz, belge ve noter adımlarını tek bir işlem dosyasında toplayan bir pazar yeri ve işlem yönetimi platformudur.',
    pillarsTitle: 'Planlanan temel modüller',
    pillars: [
      {
        title: 'İşlem dosyası',
        body: 'Teklif zinciri, durum geçişleri ve kontrol listesiyle her adım kayıt altında.',
      },
      {
        title: 'Belge yönetimi',
        body: 'Hassas belgeler şifreli saklanır, yalnızca yetkili taraflarla paylaşılır.',
      },
      {
        title: 'Galeri paneli',
        body: 'Ekip, ilan ve işlem yönetimi; organizasyon bazında yetkilendirme.',
      },
    ],
    plannedNote: 'Bu modüller yol haritasında planlanmıştır; henüz kullanıma açık değildir.',
    statusLink: 'Sistem durumunu görüntüle',
  },
  status: {
    title: 'Sistem durumu',
    description: 'API ve bağımlı servislerin anlık hazır olma durumu.',
    allUp: 'Tüm sistemler çalışıyor',
    degraded: 'Bazı servisler yanıt vermiyor',
    unreachable: 'API sunucusuna ulaşılamıyor',
    unreachableHelp: 'Yerel ortamda `pnpm dev` komutunun çalıştığından emin olun.',
    refresh: 'Yenile',
    refreshing: 'Yenileniyor…',
    checkedAt: 'Son kontrol',
    latency: 'Gecikme',
    environment: 'Ortam',
    version: 'Sürüm',
    publicListings: 'Herkese açık ilanlar',
    enabled: 'Açık',
    disabled: 'Kapalı',
    up: 'Çalışıyor',
    down: 'Yanıt yok',
    checks: { database: 'Veritabanı', redis: 'Önbellek ve kuyruk', storage: 'Dosya depolama' },
  },
  errors: {
    notFoundTitle: 'Sayfa bulunamadı',
    notFoundBody: 'Aradığınız sayfa taşınmış veya hiç var olmamış olabilir.',
    genericTitle: 'Bir şeyler ters gitti',
    genericBody: 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.',
    retry: 'Tekrar dene',
    backHome: 'Ana sayfaya dön',
  },
} as const;
