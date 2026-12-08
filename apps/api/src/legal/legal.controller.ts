import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  DRAFT_LEGAL_DOCUMENTS,
  DRAFT_LEGAL_VERSION,
  PUBLIC_LEGAL_TYPES,
  type PublicLegalType,
} from '@otocheck/shared';
import { Public } from '../common/auth/policy.decorators.js';
import { AppException } from '../common/errors/app.exception.js';
import { PrismaService } from '../infra/prisma.service.js';

export interface LegalDocumentView {
  type: PublicLegalType;
  version: string;
  publishedAt: string;
  contentHash: string;
  title: string;
  body: string;
  draft: boolean;
}

@ApiTags('legal')
@Controller('legal/documents')
export class LegalController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':type/current')
  @Public()
  @ApiOperation({ summary: 'Güncel aydınlatma/rıza metni (NFR-051)' })
  async current(@Param('type') type: string): Promise<LegalDocumentView> {
    if (!(PUBLIC_LEGAL_TYPES as readonly string[]).includes(type)) {
      throw new AppException('NOT_FOUND');
    }
    const t = type as PublicLegalType;
    const doc = await this.prisma.client.consentDocument.findFirst({
      where: { type: t, publishedAt: { lte: new Date() } },
      orderBy: { publishedAt: 'desc' },
    });
    // Metin içeriği şimdilik yalnızca TASLAK sürüm için kodda; onaylı metinler
    // depolamadan (storageKey) okunacak — o zamana kadar başka sürüm 404'tür.
    if (!doc || doc.version !== DRAFT_LEGAL_VERSION) throw new AppException('NOT_FOUND');
    return {
      type: t,
      version: doc.version,
      publishedAt: doc.publishedAt.toISOString(),
      contentHash: doc.contentHash,
      ...DRAFT_LEGAL_DOCUMENTS[t],
      draft: true,
    };
  }
}
