import next from '@otocheck/config/eslint/next';

const config = [...next, { settings: { next: { rootDir: '../../apps/web' } } }];

export default config;
