import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.js';

export interface CreateClientOptions {
  connectionString: string;
  /** Havuz başına en fazla bağlantı (API ve worker ayrı havuz kullanır). */
  maxConnections?: number;
  applicationName?: string;
}

export function createPrismaClient(options: CreateClientOptions): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: options.connectionString,
    max: options.maxConnections ?? 10,
    application_name: options.applicationName ?? 'otocheck',
  });
  return new PrismaClient({ adapter });
}
