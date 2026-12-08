/**
 * Rıza/aydınlatma belgelerinin TASLAK sürümleri (seed ve API ortak kaynak).
 *
 * ÖNEMLİ: Bu metinler hukuki inceleme yapılmamış yer tutuculardır (docs/21).
 * Canlıya çıkıştan önce hukuk danışmanının onayladığı metinlerle yeni sürüm
 * olarak değiştirilmelidir; sürüm değişince kullanıcıdan yeni rıza istenir.
 */
export const DRAFT_LEGAL_VERSION = '0.1-taslak';

export const PUBLIC_LEGAL_TYPES = ['KVKK_NOTICE', 'TERMS_OF_USE', 'COMMERCIAL_MESSAGE'] as const;
export type PublicLegalType = (typeof PUBLIC_LEGAL_TYPES)[number];

/** URL'de kullanılan kısa adlar. */
export const LEGAL_SLUGS: Record<PublicLegalType, string> = {
  KVKK_NOTICE: 'aydinlatma-metni',
  TERMS_OF_USE: 'kullanim-kosullari',
  COMMERCIAL_MESSAGE: 'ticari-ileti',
};

const DRAFT_NOTICE =
  'TASLAK — hukuki inceleme bekliyor. Bu metin yalnızca geliştirme amaçlı yer tutucudur ' +
  've herhangi bir yasal uygunluk beyanı içermez.';

export const DRAFT_LEGAL_DOCUMENTS: Record<PublicLegalType, { title: string; body: string }> = {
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

/** Hash'lenen ve saklanan içerik biçimi (contentHash bu metin üzerinden). */
export function renderLegalContent(type: PublicLegalType): string {
  const d = DRAFT_LEGAL_DOCUMENTS[type];
  return `# ${d.title}\n\n${d.body}\n`;
}
