import {
  LISTING_STATUSES,
  LISTING_TERMINAL_STATUSES,
  LISTING_TRANSITIONS,
  TRANSACTION_STATUSES,
  TRANSACTION_TERMINAL_STATUSES,
  TRANSACTION_TRANSITIONS,
  canTransitionListing,
  canTransitionTransaction,
  listingAllowedTargets,
  transactionAllowedTargets,
} from '../src/index.js';

describe('TRANSACTION_TRANSITIONS (BP-04)', () => {
  it('yalnızca tanımlı durumları kullanır ve tekrar eden geçiş içermez', () => {
    const keys = new Set<string>();
    for (const t of TRANSACTION_TRANSITIONS) {
      expect(TRANSACTION_STATUSES).toContain(t.to);
      if (t.from !== null) expect(TRANSACTION_STATUSES).toContain(t.from);
      const key = `${t.from}->${t.to}`;
      expect(keys.has(key)).toBe(false);
      keys.add(key);
      expect(t.actors.length).toBeGreaterThan(0);
    }
  });

  it('terminal durumlardan çıkış yoktur (INV-T: COMPLETED/CANCELLED kapalı)', () => {
    for (const s of TRANSACTION_TERMINAL_STATUSES) {
      expect(transactionAllowedTargets(s)).toEqual([]);
    }
  });

  it('terminal olmayan her durumdan iptal edilebilir', () => {
    for (const s of TRANSACTION_STATUSES.filter(
      (x) => !TRANSACTION_TERMINAL_STATUSES.includes(x),
    )) {
      expect(transactionAllowedTargets(s)).toContain('CANCELLED');
    }
  });

  it('her durum başlangıçtan erişilebilirdir', () => {
    const reachable = new Set<string>();
    const queue = TRANSACTION_TRANSITIONS.filter((t) => t.from === null).map((t) => t.to);
    while (queue.length) {
      const s = queue.shift()!;
      if (reachable.has(s)) continue;
      reachable.add(s);
      queue.push(...transactionAllowedTargets(s));
    }
    expect([...reachable].sort()).toEqual([...TRANSACTION_STATUSES].sort());
  });

  it('NEGOTIATION → PAYMENT_PENDING atlanamaz', () => {
    expect(canTransitionTransaction('NEGOTIATION', 'PAYMENT_PENDING', 'BUYER')).toBe(false);
  });

  it('aktör yetkisi uygulanır', () => {
    expect(canTransitionTransaction('NEGOTIATION', 'INSPECTION', 'BUYER')).toBe(true);
    expect(canTransitionTransaction('NEGOTIATION', 'INSPECTION', 'SELLER')).toBe(false);
    expect(canTransitionTransaction('NOTARY_PENDING', 'COMPLETED', 'BUYER')).toBe(false);
    expect(canTransitionTransaction('NOTARY_PENDING', 'CANCELLED', 'PLATFORM_ADMIN')).toBe(true);
    expect(transactionAllowedTargets('NEGOTIATION', 'SELLER')).toEqual([
      'DOCUMENT_CHECK',
      'CANCELLED',
    ]);
  });
});

describe('LISTING_TRANSITIONS', () => {
  it('yalnızca tanımlı durumları kullanır', () => {
    for (const t of LISTING_TRANSITIONS) {
      expect(LISTING_STATUSES).toContain(t.to);
      if (t.from !== null) expect(LISTING_STATUSES).toContain(t.from);
    }
  });

  it('SOLD terminaldir', () => {
    for (const s of LISTING_TERMINAL_STATUSES) expect(listingAllowedTargets(s)).toEqual([]);
  });

  it('RESERVED yalnızca sistem tarafından çözülür (INV-L04)', () => {
    expect(listingAllowedTargets('RESERVED', 'OWNER')).toEqual([]);
    expect(listingAllowedTargets('RESERVED', 'SYSTEM').sort()).toEqual(['ACTIVE', 'SOLD']);
  });

  it('yayına alma yalnızca moderatörle olur', () => {
    expect(canTransitionListing('PENDING_APPROVAL', 'ACTIVE', 'OWNER')).toBe(false);
    expect(canTransitionListing('PENDING_APPROVAL', 'ACTIVE', 'MODERATOR')).toBe(true);
    expect(canTransitionListing('DRAFT', 'ACTIVE', 'MODERATOR')).toBe(false);
  });
});
