import { z } from 'zod';
import { emailSchema } from './auth.js';
import { ASSIGNABLE_MEMBER_PERMISSIONS, type PermissionCode } from './permissions.js';

/**
 * Vergi kimlik numarası (VKN, 10 hane) kontrol basamağı doğrulaması (GİB algoritması).
 * Yalnızca biçim/kontrol hanesi doğrular; numaranın gerçekten kayıtlı olduğunu
 * doğrulamaz (resmî entegrasyon yok — docs/21).
 */
export function isValidVkn(vkn: string): boolean {
  if (!/^\d{10}$/.test(vkn)) return false;
  const d = [...vkn].map(Number);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const tmp = (d[i]! + 9 - i) % 10;
    let v = (tmp * 2 ** (9 - i)) % 9;
    if (tmp !== 0 && v === 0) v = 9;
    sum += v;
  }
  return (10 - (sum % 10)) % 10 === d[9];
}

/** T.C. kimlik no (11 hane) kontrol basamakları — şahıs şirketleri vergi no olarak kullanır. */
export function isValidTckn(tckn: string): boolean {
  if (!/^[1-9]\d{10}$/.test(tckn)) return false;
  const d = [...tckn].map(Number);
  const odd = d[0]! + d[2]! + d[4]! + d[6]! + d[8]!;
  const even = d[1]! + d[3]! + d[5]! + d[7]!;
  const d10 = (((odd * 7 - even) % 10) + 10) % 10;
  const d11 = d.slice(0, 10).reduce((a, b) => a + b, 0) % 10;
  return d10 === d[9] && d11 === d[10];
}

/** Gösterim için maskeleme (docs/20 §5): yalnızca son 2 hane. */
export function maskTaxNumber(value: string): string {
  return `${'•'.repeat(Math.max(0, value.length - 2))}${value.slice(-2)}`;
}

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{10,20}$/, 'Geçerli bir telefon numarası girin')
  .optional();

export const createOrganizationSchema = z.strictObject({
  legalName: text(200),
  displayName: text(100),
  taxNumber: z
    .string()
    .trim()
    .refine((v) => isValidVkn(v) || isValidTckn(v), 'Geçerli bir vergi kimlik numarası girin'),
  taxOffice: text(100),
  mersisNumber: z
    .string()
    .trim()
    .regex(/^\d{16}$/, 'MERSİS numarası 16 haneli olmalı')
    .optional(),
  phone,
  email: emailSchema.optional(),
  city: text(60),
  district: text(60),
  addressLine: text(300),
  description: optionalText(2000),
});
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

export const updateOrganizationSchema = createOrganizationSchema
  .pick({
    displayName: true,
    phone: true,
    email: true,
    city: true,
    district: true,
    addressLine: true,
    description: true,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'En az bir alan gönderilmeli');
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;

const assignable = z.enum(ASSIGNABLE_MEMBER_PERMISSIONS as [PermissionCode, ...PermissionCode[]]);

export const inviteMemberSchema = z.strictObject({
  email: emailSchema,
  memberRole: z.enum(['ADMIN', 'EMPLOYEE']).default('EMPLOYEE'),
  permissions: z.array(assignable).max(ASSIGNABLE_MEMBER_PERMISSIONS.length).default([]),
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const updateMemberSchema = z.strictObject({
  permissions: z.array(assignable).max(ASSIGNABLE_MEMBER_PERMISSIONS.length),
});

/** Türkçe karakterleri sadeleştirip URL kısa adı üretir. */
export function slugify(value: string): string {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', i: 'i', ö: 'o', ş: 's', ü: 'u' };
  return value
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşü]/g, (c) => map[c] ?? c)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
