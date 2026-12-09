import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
  ROLES,
  type PermissionCode,
  type RoleCode,
} from '@otocheck/shared';
import type { PrismaClient } from '../src/generated/client.js';

/**
 * Referans veri: roller, izinler, varsayılan rol-izin eşlemesi (docs/20 §4.2).
 * Tüm ortamlarda çalışır ve idempotenttir. Mevcut eşlemeleri SİLMEZ; admin
 * panelinden yapılan değişiklikler korunur.
 */
export async function seedReference(
  prisma: PrismaClient,
): Promise<{ roles: number; permissions: number }> {
  for (const [code, def] of Object.entries(PERMISSIONS)) {
    await prisma.permission.upsert({
      where: { code },
      create: { code, description: def.description, orgScoped: def.orgScoped },
      update: { description: def.description, orgScoped: def.orgScoped },
    });
  }
  const perms = await prisma.permission.findMany({ select: { id: true, code: true } });
  const permId = new Map(perms.map((p) => [p.code, p.id]));

  for (const [code, name] of Object.entries(ROLES)) {
    const role = await prisma.role.upsert({
      where: { code },
      create: { code, name },
      update: { name },
    });
    const codes: readonly PermissionCode[] = DEFAULT_ROLE_PERMISSIONS[code as RoleCode];
    await prisma.rolePermission.createMany({
      data: codes.map((c) => ({ roleId: role.id, permissionId: permId.get(c)! })),
      skipDuplicates: true,
    });
  }
  return { roles: Object.keys(ROLES).length, permissions: perms.length };
}

/**
 * Donanım (equipment) referans listesi (FR-022). Genel donanım adlarıdır; marka/model
 * verisi değildir. Mevcut kayıtlar silinmez, yalnızca ad/kategori güncellenir (AC-039).
 */
export const REFERENCE_FEATURES: ReadonlyArray<{ code: string; name: string; category: string }> = [
  { code: 'ABS', name: 'ABS', category: 'SAFETY' },
  { code: 'ESP', name: 'ESP / denge kontrolü', category: 'SAFETY' },
  { code: 'AIRBAG_DRIVER', name: 'Sürücü hava yastığı', category: 'SAFETY' },
  { code: 'AIRBAG_PASSENGER', name: 'Yolcu hava yastığı', category: 'SAFETY' },
  { code: 'AIRBAG_SIDE', name: 'Yan hava yastıkları', category: 'SAFETY' },
  { code: 'AIRBAG_CURTAIN', name: 'Perde hava yastıkları', category: 'SAFETY' },
  { code: 'ISOFIX', name: 'ISOFIX', category: 'SAFETY' },
  { code: 'LANE_ASSIST', name: 'Şerit takip asistanı', category: 'SAFETY' },
  { code: 'BLIND_SPOT', name: 'Kör nokta uyarısı', category: 'SAFETY' },
  { code: 'AEB', name: 'Otonom acil fren', category: 'SAFETY' },
  { code: 'TPMS', name: 'Lastik basınç sensörü', category: 'SAFETY' },
  { code: 'AIR_CONDITIONING', name: 'Klima (manuel)', category: 'COMFORT' },
  { code: 'CLIMATE_CONTROL', name: 'Otomatik klima', category: 'COMFORT' },
  { code: 'CRUISE_CONTROL', name: 'Hız sabitleyici', category: 'COMFORT' },
  { code: 'ADAPTIVE_CRUISE', name: 'Adaptif hız sabitleyici', category: 'COMFORT' },
  { code: 'KEYLESS_ENTRY', name: 'Anahtarsız giriş', category: 'COMFORT' },
  { code: 'HEATED_SEATS', name: 'Isıtmalı koltuklar', category: 'COMFORT' },
  { code: 'LEATHER_SEATS', name: 'Deri koltuklar', category: 'COMFORT' },
  { code: 'ELECTRIC_SEATS', name: 'Elektrikli koltuklar', category: 'COMFORT' },
  { code: 'ELECTRIC_MIRRORS', name: 'Elektrikli aynalar', category: 'COMFORT' },
  { code: 'ELECTRIC_WINDOWS', name: 'Elektrikli camlar', category: 'COMFORT' },
  { code: 'PARKING_SENSORS', name: 'Park sensörü', category: 'COMFORT' },
  { code: 'REAR_CAMERA', name: 'Geri görüş kamerası', category: 'COMFORT' },
  { code: 'CAMERA_360', name: '360° kamera', category: 'COMFORT' },
  { code: 'RAIN_SENSOR', name: 'Yağmur sensörü', category: 'COMFORT' },
  { code: 'TOUCHSCREEN', name: 'Dokunmatik ekran', category: 'MULTIMEDIA' },
  { code: 'NAVIGATION', name: 'Navigasyon', category: 'MULTIMEDIA' },
  { code: 'BLUETOOTH', name: 'Bluetooth', category: 'MULTIMEDIA' },
  { code: 'PHONE_MIRRORING', name: 'Telefon yansıtma (CarPlay / Android Auto)', category: 'MULTIMEDIA' },
  { code: 'USB', name: 'USB girişi', category: 'MULTIMEDIA' },
  { code: 'PREMIUM_AUDIO', name: 'Premium ses sistemi', category: 'MULTIMEDIA' },
  { code: 'ALLOY_WHEELS', name: 'Alaşım jantlar', category: 'EXTERIOR' },
  { code: 'SUNROOF', name: 'Sunroof', category: 'EXTERIOR' },
  { code: 'PANORAMIC_ROOF', name: 'Panoramik cam tavan', category: 'EXTERIOR' },
  { code: 'LED_HEADLIGHTS', name: 'LED farlar', category: 'EXTERIOR' },
  { code: 'FOG_LIGHTS', name: 'Sis farları', category: 'EXTERIOR' },
  { code: 'TOW_HITCH', name: 'Çeki demiri', category: 'EXTERIOR' },
  { code: 'ROOF_RAILS', name: 'Tavan rayı', category: 'EXTERIOR' },
]; // prettier-ignore

export async function seedFeatures(prisma: PrismaClient): Promise<number> {
  for (const f of REFERENCE_FEATURES) {
    await prisma.feature.upsert({
      where: { code: f.code },
      create: f,
      update: { name: f.name, category: f.category },
    });
  }
  return REFERENCE_FEATURES.length;
}
