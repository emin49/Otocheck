import { createHash } from 'node:crypto';
import type { PrismaClient } from '../src/generated/client.js';
import type { ConsentType } from '../src/generated/enums.js';

/**
 * Rıza/aydınlatma belgelerinin TASLAK sürümleri.
 *
 * ÖNEMLİ: Bu metinler hukuki inceleme yapılmamış yer tutuculardır (docs/21,
 * OQ kayıtları). Canlıya çıkıştan önce hukuk danışmanının onayladığı metinlerle
 * yeni sürüm olarak değiştirilmelidir; sürüm değişince yeni rıza istenir.
 */
export const DRAFT_LEGAL_VERSION = '0.1-taslak';

const DRAFT_NOTICE =
  'TASLAK — hukuki inceleme bekliyor. Bu metin yalnızca geliştirme amaçlı yer tutucudur ' +
  've herhangi bir yasal uygunluk beyanı içermez.';

export const DRAFT_LEGAL_DOCUMENTS: Record<
  Extract<ConsentType, 'KVKK_NOTICE' | 'TERMS_OF_USE' | 'COMMERCIAL_MESSAGE'>,
  { title: string; body: string }
> = {
  KVKK_NOTICE: {
    title: 'Kişisel Verilerin İşlenmesine İlişkin Aydınlatma Metni',
    body: `${DRAFT_NOTICE}\n\nNihai metin; veri sorumlusu, işleme amaçları, aktarım ve haklar bölümleriyle hazırlanacaktır.`,
  },
  TERMS_OF_USE: {
    title: 'Kullanım Koşulları',
    body: `${DRAFT_NOTICE}\n\nNihai kullanım koşulları hukuk incelemesinden sonra yayımlanacaktır.`,
  },
  COMMERCIAL_MESSAGE: {
    title: 'Ticari Elektronik İleti Onayı',
    body: `${DRAFT_NOTICE}\n\nOnay isteğe bağlıdır; verilmemesi hizmet kullanımını etkilemez.`,
  },
};

export async function seedLegalDocuments(prisma: PrismaClient): Promise<number> {
  for (const [type, doc] of Object.entries(DRAFT_LEGAL_DOCUMENTS)) {
    const content = `# ${doc.title}\n\n${doc.body}\n`;
    await prisma.consentDocument.upsert({
      where: { type_version: { type: type as ConsentType, version: DRAFT_LEGAL_VERSION } },
      create: {
        type: type as ConsentType,
        version: DRAFT_LEGAL_VERSION,
        contentHash: createHash('sha256').update(content).digest('hex'),
        storageKey: `legal/${type.toLowerCase()}/${DRAFT_LEGAL_VERSION}.md`,
        publishedAt: new Date('2026-12-08T00:00:00Z'),
      },
      update: {},
    });
  }
  return Object.keys(DRAFT_LEGAL_DOCUMENTS).length;
}
