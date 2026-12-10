import { allowedTargets, findTransition, type Transition } from './state-machine.js';

/** Prisma `ListingStatus` enum'u ile birebir aynı olmalı (database paketinde test edilir). */
export const LISTING_STATUSES = [
  'DRAFT',
  'PENDING_APPROVAL',
  'ACTIVE',
  'RESERVED',
  'SOLD',
  'REJECTED',
  'ARCHIVED',
] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export type ListingActor = 'OWNER' | 'MODERATOR' | 'SYSTEM';

/** Kaynak: docs/06-functional-requirements.md (M2 durum diyagramı), BR-014/015, FR-028. */
export const LISTING_TRANSITIONS: readonly Transition<ListingStatus, ListingActor>[] = [
  { from: null, to: 'DRAFT', actors: ['OWNER'] },
  {
    from: 'DRAFT',
    to: 'PENDING_APPROVAL',
    actors: ['OWNER'],
    guard: 'BR-001 zorunlu alanlar ve ≥3 işlenmiş fotoğraf',
  },
  { from: 'PENDING_APPROVAL', to: 'ACTIVE', actors: ['MODERATOR'] },
  { from: 'PENDING_APPROVAL', to: 'REJECTED', actors: ['MODERATOR'], guard: 'Gerekçe zorunlu' },
  { from: 'PENDING_APPROVAL', to: 'DRAFT', actors: ['OWNER'] },
  { from: 'REJECTED', to: 'DRAFT', actors: ['OWNER'] },
  {
    from: 'ACTIVE',
    to: 'PENDING_APPROVAL',
    actors: ['SYSTEM'],
    guard: 'FR-028 kritik alan düzenlemesi',
  },
  { from: 'ACTIVE', to: 'RESERVED', actors: ['SYSTEM'], guard: 'BR-014 işlem PAYMENT_PENDING' },
  { from: 'RESERVED', to: 'ACTIVE', actors: ['SYSTEM'], guard: 'BR-015 rezerve eden işlem iptal' },
  {
    from: 'RESERVED',
    to: 'SOLD',
    actors: ['SYSTEM'],
    guard: 'BR-015 rezerve eden işlem COMPLETED',
  },
  {
    from: 'ACTIVE',
    to: 'REJECTED',
    actors: ['MODERATOR'],
    guard: 'FR-222 yayından kaldırma; gerekçe zorunlu, açık işlem yok (ADR-026)',
  },
  { from: 'ACTIVE', to: 'SOLD', actors: ['OWNER'], guard: 'Platform dışı satış beyanı' },
  { from: 'ACTIVE', to: 'ARCHIVED', actors: ['OWNER', 'SYSTEM'], guard: 'FR-029 açık işlem yok' },
  { from: 'REJECTED', to: 'ARCHIVED', actors: ['OWNER', 'SYSTEM'] },
  { from: 'DRAFT', to: 'ARCHIVED', actors: ['OWNER', 'SYSTEM'] },
  { from: 'ARCHIVED', to: 'DRAFT', actors: ['OWNER'] },
];

export const LISTING_TERMINAL_STATUSES: readonly ListingStatus[] = ['SOLD'];

/** Herkese açık görünür durumlar (docs/20 §4.3). */
export const LISTING_PUBLIC_STATUSES: readonly ListingStatus[] = ['ACTIVE', 'RESERVED', 'SOLD'];

export const listingAllowedTargets = (from: ListingStatus, actor?: ListingActor) =>
  allowedTargets(LISTING_TRANSITIONS, from, actor);

export const canTransitionListing = (from: ListingStatus, to: ListingStatus, actor: ListingActor) =>
  findTransition(LISTING_TRANSITIONS, from, to)?.actors.includes(actor) ?? false;
