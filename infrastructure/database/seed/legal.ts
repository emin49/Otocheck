import { createHash } from 'node:crypto';
import { DRAFT_LEGAL_VERSION, PUBLIC_LEGAL_TYPES, renderLegalContent } from '@otocheck/shared';
import type { PrismaClient } from '../src/generated/client.js';

/** TASLAK rıza belgelerini kaydeder (metinler: packages/shared/src/legal.ts). */
export async function seedLegalDocuments(prisma: PrismaClient): Promise<number> {
  for (const type of PUBLIC_LEGAL_TYPES) {
    await prisma.consentDocument.upsert({
      where: { type_version: { type, version: DRAFT_LEGAL_VERSION } },
      create: {
        type,
        version: DRAFT_LEGAL_VERSION,
        contentHash: createHash('sha256').update(renderLegalContent(type)).digest('hex'),
        storageKey: `legal/${type.toLowerCase()}/${DRAFT_LEGAL_VERSION}.md`,
        publishedAt: new Date('2026-12-08T00:00:00Z'),
      },
      update: {},
    });
  }
  return PUBLIC_LEGAL_TYPES.length;
}
