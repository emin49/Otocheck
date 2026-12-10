import { Global, Module } from '@nestjs/common';
import { FieldCryptoService } from './field-crypto.service.js';
import { MalwareScannerService } from './malware-scanner.service.js';
import { PrismaService } from './prisma.service.js';
import { RedisService } from './redis.service.js';
import { StorageService } from './storage.service.js';

@Global()
@Module({
  providers: [
    PrismaService,
    RedisService,
    StorageService,
    FieldCryptoService,
    MalwareScannerService,
  ],
  exports: [PrismaService, RedisService, StorageService, FieldCryptoService, MalwareScannerService],
})
export class InfraModule {}
