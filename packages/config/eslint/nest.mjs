// @ts-check
import tseslint from 'typescript-eslint';
import base from './base.mjs';

/** NestJS: decorator metadata için tip-importları değer olarak kalmalı. */
export default tseslint.config(...base, {
  rules: {
    // Nest DI, constructor parametre tiplerini çalışma zamanında okur;
    // `import type` bu metadatayı siler.
    '@typescript-eslint/consistent-type-imports': 'off',
  },
});
