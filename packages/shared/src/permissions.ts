/**
 * İzin ve rol kataloğu (docs/20-security-and-privacy.md §4.2). Seed bu kataloğu
 * veritabanına yazar; çalışma zamanında kaynak DB'dir (ADR-019).
 * `orgScoped`: izin, organizasyon üyeliği bağlamında değerlendirilir.
 */
export const PERMISSIONS = {
  'listing.create': { description: 'Kendi adına ilan', orgScoped: false },
  'offer.create': { description: 'Teklif verme', orgScoped: false },
  'transaction.create': { description: 'İlansız işlem', orgScoped: false },
  'valuation.create': { description: 'Değerleme', orgScoped: false },
  'complaint.create': { description: 'Şikâyet', orgScoped: false },
  'org.listings.manage': { description: 'Org ilanları', orgScoped: true },
  'org.offers.respond': { description: 'Org adına teklif', orgScoped: true },
  'org.transactions.manage': { description: 'Org işlemleri', orgScoped: true },
  'org.price.change': { description: 'Fiyat değiştirme', orgScoped: true },
  'org.members.read': { description: 'Ekibi görüntüleme', orgScoped: true },
  'org.members.manage': { description: 'Ekip yönetimi', orgScoped: true },
  'org.reports.read': { description: 'Raporlar', orgScoped: true },
  'org.settings.manage': { description: 'Org profil ve belgeleri', orgScoped: true },
  'inspection.report.submit': { description: 'Atanmış randevuya rapor', orgScoped: true },
  'listing.moderate': { description: 'Moderasyon', orgScoped: false },
  'organization.read.any': { description: 'Org inceleme', orgScoped: false },
  'organization.verify': { description: 'Org doğrulama', orgScoped: false },
  'user.read.any': { description: 'Kullanıcı görüntüleme', orgScoped: false },
  'user.suspend': { description: 'Kullanıcı askıya alma', orgScoped: false },
  'user.roles.manage': { description: 'Rol yönetimi', orgScoped: false },
  'transaction.read.any': { description: 'Break-glass işlem erişimi', orgScoped: false },
  'transaction.cancel.any': { description: 'Zorla iptal', orgScoped: false },
  'document.verify': { description: 'Belge doğrulama', orgScoped: false },
  'complaint.manage': { description: 'Şikâyet yönetimi', orgScoped: false },
  'catalog.manage': { description: 'Katalog yönetimi', orgScoped: false },
  'fee.manage': { description: 'Ücret tarifeleri', orgScoped: false },
  'settings.manage': { description: 'Sistem ayarları', orgScoped: false },
  'inspection_provider.manage': { description: 'Ekspertiz sağlayıcıları', orgScoped: false },
  'audit.read': { description: 'Denetim logu', orgScoped: false },
  'dsr.manage': { description: 'KVKK başvuruları', orgScoped: false },
  'admin.dashboard.read': { description: 'Admin paneli', orgScoped: false },
} as const satisfies Record<string, { description: string; orgScoped: boolean }>;

export type PermissionCode = keyof typeof PERMISSIONS;

export const ROLES = {
  VISITOR: 'Ziyaretçi',
  INDIVIDUAL_BUYER: 'Bireysel alıcı',
  INDIVIDUAL_SELLER: 'Bireysel satıcı',
  DEALER_ADMIN: 'Galeri yöneticisi',
  DEALER_EMPLOYEE: 'Galeri çalışanı',
  INSPECTION_PROVIDER: 'Ekspertiz sağlayıcı',
  PLATFORM_ADMIN: 'Platform yöneticisi',
  SUPPORT_AGENT: 'Destek temsilcisi',
} as const;

export type RoleCode = keyof typeof ROLES;

const IDENTIFIED: PermissionCode[] = ['valuation.create', 'complaint.create'];

/**
 * Varsayılan rol → izin eşlemesi. DEALER_EMPLOYEE için "atanabilir" izinler
 * varsayılan değildir; üye bazında `member_permissions` ile verilir.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<RoleCode, readonly PermissionCode[]> = {
  VISITOR: ['valuation.create'],
  INDIVIDUAL_BUYER: [...IDENTIFIED, 'offer.create', 'transaction.create'],
  INDIVIDUAL_SELLER: [...IDENTIFIED, 'listing.create', 'transaction.create'],
  DEALER_ADMIN: [
    ...IDENTIFIED,
    'org.listings.manage',
    'org.offers.respond',
    'org.transactions.manage',
    'org.price.change',
    'org.members.read',
    'org.members.manage',
    'org.reports.read',
    'org.settings.manage',
  ],
  DEALER_EMPLOYEE: [...IDENTIFIED],
  INSPECTION_PROVIDER: [...IDENTIFIED, 'inspection.report.submit'],
  PLATFORM_ADMIN: [
    ...IDENTIFIED,
    'listing.moderate',
    'organization.read.any',
    'organization.verify',
    'user.read.any',
    'user.suspend',
    'user.roles.manage',
    'transaction.read.any',
    'transaction.cancel.any',
    'document.verify',
    'complaint.manage',
    'catalog.manage',
    'fee.manage',
    'settings.manage',
    'inspection_provider.manage',
    'audit.read',
    'dsr.manage',
    'admin.dashboard.read',
  ],
  SUPPORT_AGENT: [
    ...IDENTIFIED,
    'organization.read.any',
    'user.read.any',
    'transaction.read.any',
    'complaint.manage',
    'audit.read',
    'admin.dashboard.read',
  ],
};

/** DEALER_EMPLOYEE'ye üye bazında atanabilen izinler. */
export const ASSIGNABLE_MEMBER_PERMISSIONS: readonly PermissionCode[] = [
  'org.listings.manage',
  'org.offers.respond',
  'org.transactions.manage',
  'org.price.change',
  'org.reports.read',
];
