import 'reflect-metadata';
import { loadLocalEnv } from './load-env.js';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './bootstrap.js';
import { APP_ENV, type AppEnv } from './config/config.module.js';

async function main(): Promise<void> {
  loadLocalEnv();
  process.env.OTOCHECK_PROCESS ??= 'api';
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  configureApp(app);
  const env = app.get<AppEnv>(APP_ENV);
  await app.listen(env.API_PORT);
}

void main();
