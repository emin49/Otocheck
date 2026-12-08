import { Global, Module } from '@nestjs/common';
import { FieldCryptoService } from './field-crypto.service.js';
import { PrismaService } from './prisma.service.js';
import { RedisService } from './redis.service.js';
import { StorageService } from './storage.service.js';

@Global()
@Module({
  providers: [PrismaService, RedisService, StorageService, FieldCryptoService],
  exports: [PrismaService, RedisService, StorageService, FieldCryptoService],
})
export class InfraModule {}
