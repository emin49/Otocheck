// Kök dizindeki script dosyaları için (uygulamalar kendi eslint.config.mjs dosyasını kullanır).
import base from '@otocheck/config/eslint/base';

export default [
  { ignores: ['apps/**', 'packages/**', 'infrastructure/**', 'docs/**', 'site/**'] },
  ...base,
  { files: ['scripts/**/*.mjs'], rules: { 'no-console': 'off' } },
];
