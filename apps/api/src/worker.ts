import 'reflect-metadata';
import { loadLocalEnv } from './load-env.js';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { WorkerModule } from './worker/worker.module.js';

async function main(): Promise<void> {
  loadLocalEnv();
  process.env.OTOCHECK_PROCESS ??= 'worker';
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  app.get(Logger).log('Worker başladı');
}

void main();
