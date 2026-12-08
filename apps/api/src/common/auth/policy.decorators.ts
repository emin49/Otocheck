import { applyDecorators, SetMetadata } from '@nestjs/common';
import type { PermissionCode } from '@otocheck/shared';

export const IS_PUBLIC = 'otocheck:isPublic';
export const REQUIRED_POLICY = 'otocheck:requiredPolicy';

/** Kimlik doğrulaması gerektirmeyen uç nokta (docs/20 §4.1). Bilinçli kullanılmalı. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/**
 * Uç noktanın gerektirdiği izin(ler). Kaynak politikaları (CASL) Faz 4'te
 * servis katmanında eklenecek; bu dekoratör RBAC katmanını tanımlar.
 */
export const RequirePolicy = (...permissions: PermissionCode[]) =>
  SetMetadata(REQUIRED_POLICY, permissions);

/** Oturum gerektirir, ek izin gerektirmez (docs/19'daki "oturum" yetkisi). */
export const Authenticated = () => SetMetadata(REQUIRED_POLICY, [] as PermissionCode[]);

export const ORG_POLICY = 'otocheck:orgPolicy';

export interface OrgPolicyMeta {
  /** Organizasyon kimliğini taşıyan route parametresi. */
  param: string;
  /** Üyenin bu org'da sahip olması gereken org izinleri (boş = yalnızca üyelik). */
  permissions: PermissionCode[];
  /** Üye olmayan ama bu platform iznine sahip kullanıcı (ör. admin) okuyabilir. */
  readAnyPermission?: PermissionCode;
}

/**
 * Organizasyon bağlamlı yetki (docs/20 §4.1 katman 3). Oturum gerektirir;
 * üye olmayan kullanıcıya kaynak 404 görünür (varlığı sızdırılmaz), üye ama
 * izinsiz ise 403.
 */
export const RequireOrgPolicy = (meta: OrgPolicyMeta) =>
  applyDecorators(
    SetMetadata(REQUIRED_POLICY, [] as PermissionCode[]),
    SetMetadata(ORG_POLICY, meta),
  );
