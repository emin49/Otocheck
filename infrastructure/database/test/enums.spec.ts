import { LISTING_STATUSES, TRANSACTION_STATUSES } from '@otocheck/shared';
import { ListingStatus, TransactionStatus } from '../src/generated/enums.js';
import { demoSeedAllowed } from '../seed/seed.js';

describe('Prisma enum ↔ @otocheck/shared eşleşmesi', () => {
  it('ListingStatus aynıdır', () => {
    expect(Object.values(ListingStatus).sort()).toEqual([...LISTING_STATUSES].sort());
  });
  it('TransactionStatus aynıdır', () => {
    expect(Object.values(TransactionStatus).sort()).toEqual([...TRANSACTION_STATUSES].sort());
  });
});

describe('demoSeedAllowed', () => {
  it('üretimde demo verisi yüklenmez', () => {
    expect(demoSeedAllowed({ APP_ENV: 'production' })).toBe(false);
    expect(demoSeedAllowed({ NODE_ENV: 'production', APP_ENV: 'staging' })).toBe(false);
  });
  it('yerelde varsayılan açık, SEED_DEMO=false ile kapanır', () => {
    expect(demoSeedAllowed({ APP_ENV: 'local' })).toBe(true);
    expect(demoSeedAllowed({ APP_ENV: 'local', SEED_DEMO: 'false' })).toBe(false);
  });
});
