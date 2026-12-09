import {
  BODY_TYPES,
  DAMAGE_PARTS,
  DAMAGE_STATES,
  DRIVETRAINS,
  FUEL_TYPES,
  LISTING_STATUSES,
  TRANSACTION_STATUSES,
  TRANSMISSIONS,
  VEHICLE_CONDITIONS,
} from '@otocheck/shared';
import {
  BodyType,
  DamagePart,
  DamageState,
  Drivetrain,
  FuelType,
  ListingStatus,
  Transmission,
  TransactionStatus,
  VehicleCondition,
} from '../src/generated/enums.js';
import { demoSeedAllowed } from '../seed/seed.js';

describe('Prisma enum ↔ @otocheck/shared eşleşmesi', () => {
  it('ListingStatus aynıdır', () => {
    expect(Object.values(ListingStatus).sort()).toEqual([...LISTING_STATUSES].sort());
  });
  it('TransactionStatus aynıdır', () => {
    expect(Object.values(TransactionStatus).sort()).toEqual([...TRANSACTION_STATUSES].sort());
  });
  it.each([
    ['BodyType', BodyType, BODY_TYPES],
    ['FuelType', FuelType, FUEL_TYPES],
    ['Transmission', Transmission, TRANSMISSIONS],
    ['Drivetrain', Drivetrain, DRIVETRAINS],
    ['VehicleCondition', VehicleCondition, VEHICLE_CONDITIONS],
    ['DamagePart', DamagePart, DAMAGE_PARTS],
    ['DamageState', DamageState, DAMAGE_STATES],
  ] as const)('%s aynıdır', (_, prismaEnum, shared) => {
    expect(Object.values(prismaEnum).sort()).toEqual([...shared].sort());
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
