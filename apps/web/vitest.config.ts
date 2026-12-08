import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      // 'server-only' RSC dışında içe aktarılınca hata fırlatır; birim testte etkisiz.
      'server-only': path.resolve(import.meta.dirname, 'test/server-only-stub.ts'),
    },
  },
  test: { include: ['test/**/*.spec.ts'], globals: true },
});
