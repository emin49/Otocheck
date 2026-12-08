import base from '@otocheck/config/eslint/base';

export default [...base, { ignores: ['src/generated/**', 'prisma/migrations/**'] }];
