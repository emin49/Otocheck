import { allowedTargets, findTransition, type Transition } from './state-machine.js';

/** Prisma `TransactionStatus` enum'u ile birebir aynı olmalı. */
export const TRANSACTION_STATUSES = [
  'DRAFT',
  'NEGOTIATION',
  'INSPECTION',
  'DOCUMENT_CHECK',
  'PAYMENT_PENDING',
  'NOTARY_PENDING',
  'COMPLETED',
  'CANCELLED',
] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export type TransactionActor = 'BUYER' | 'SELLER' | 'SYSTEM' | 'PLATFORM_ADMIN';

export const TRANSACTION_TERMINAL_STATUSES: readonly TransactionStatus[] = [
  'COMPLETED',
  'CANCELLED',
];

const CANCELLABLE: readonly TransactionStatus[] = [
  'DRAFT',
  'NEGOTIATION',
  'INSPECTION',
  'DOCUMENT_CHECK',
  'PAYMENT_PENDING',
  'NOTARY_PENDING',
];

/** Kaynak: docs/14-business-processes.md "Geçiş tablosu" (BP-04). */
export const TRANSACTION_TRANSITIONS: readonly Transition<TransactionStatus, TransactionActor>[] = [
  { from: null, to: 'NEGOTIATION', actors: ['BUYER'], guard: 'İlan ACTIVE; BR-013, BR-017' },
  { from: null, to: 'DRAFT', actors: ['BUYER', 'SELLER'] },
  { from: 'DRAFT', to: 'NEGOTIATION', actors: ['SYSTEM'], guard: 'İki taraf katılımcı' },
  { from: 'NEGOTIATION', to: 'INSPECTION', actors: ['BUYER'], guard: 'ACCEPTED teklif' },
  {
    from: 'NEGOTIATION',
    to: 'DOCUMENT_CHECK',
    actors: ['BUYER', 'SELLER'],
    guard: 'ACCEPTED teklif; alıcının ekspertiz feragat beyanı; iki taraf onayı',
  },
  {
    from: 'INSPECTION',
    to: 'DOCUMENT_CHECK',
    actors: ['BUYER'],
    guard: 'Rapor/randevu tamam veya feragat',
  },
  { from: 'INSPECTION', to: 'NEGOTIATION', actors: ['BUYER', 'SELLER'], guard: 'Yeniden pazarlık' },
  {
    from: 'DOCUMENT_CHECK',
    to: 'PAYMENT_PENDING',
    actors: ['BUYER', 'SELLER'],
    guard: 'Zorunlu kontrol listesi tamam',
  },
  {
    from: 'PAYMENT_PENDING',
    to: 'NOTARY_PENDING',
    actors: ['BUYER'],
    guard: 'Ödeme kaydı ≥ USER_DECLARED',
  },
  {
    from: 'NOTARY_PENDING',
    to: 'COMPLETED',
    actors: ['SYSTEM'],
    guard: 'İki tarafın tamamlandı onayı',
  },
  ...CANCELLABLE.map((from): Transition<TransactionStatus, TransactionActor> => ({
    from,
    to: 'CANCELLED',
    actors: ['BUYER', 'SELLER', 'PLATFORM_ADMIN'],
    guard: 'Gerekçe zorunlu',
  })),
];

export const transactionAllowedTargets = (from: TransactionStatus, actor?: TransactionActor) =>
  allowedTargets(TRANSACTION_TRANSITIONS, from, actor);

export const canTransitionTransaction = (
  from: TransactionStatus,
  to: TransactionStatus,
  actor: TransactionActor,
) => findTransition(TRANSACTION_TRANSITIONS, from, to)?.actors.includes(actor) ?? false;
