'use client';

import { LISTING_REJECTION_REASONS, type ListingRejectionReason } from '@otocheck/shared';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  SelectField,
  Skeleton,
  TextareaField,
} from '@otocheck/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { api, fieldErrors, problemMessage } from '@/lib/api-client';
import { kmFmt, type ModerationListing, priceFmt } from '@/lib/listing-types';
import { tr } from '@/i18n/tr';
import { statusTone } from '../listing/listing-wizard';

const t = tr.moderation;
const tl = tr.listing;
const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' });
const REASON_OPTIONS = Object.entries(LISTING_REJECTION_REASONS).map(([value, label]) => ({
  value,
  label,
}));

type Notice = { tone: 'success' | 'warning' | 'danger'; text: string };

/** Moderasyon kararı ekranı (FR-027, FR-222, AC-049–051). */
export function ModerationDetail({ id }: { id: string }) {
  const router = useRouter();
  const [listing, setListing] = useState<ModerationListing | null | 'forbidden'>();
  const [notice, setNotice] = useState<Notice>();
  const [mode, setMode] = useState<'reject' | 'takedown'>();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(
    () =>
      api<ModerationListing>('GET', `/admin/listings/${id}`).then((res) => {
        if (res.status === 401) {
          router.push(`/giris?returnTo=/yonetim/moderasyon/${id}`);
          return;
        }
        setListing(res.ok ? res.data : res.status === 403 ? 'forbidden' : null);
      }),
    [id, router],
  );

  useEffect(() => {
    let active = true;
    void api<ModerationListing>('GET', `/admin/listings/${id}`).then((res) => {
      if (!active) return;
      if (res.status === 401) return router.push(`/giris?returnTo=/yonetim/moderasyon/${id}`);
      setListing(res.ok ? res.data : res.status === 403 ? 'forbidden' : null);
    });
    return () => {
      active = false;
    };
  }, [id, router]);

  if (listing === undefined) return <Skeleton className="h-96 w-full" />;
  if (listing === 'forbidden') return <Alert tone="danger">{t.forbidden}</Alert>;
  if (listing === null) return <Alert tone="danger">{tl.notFound}</Alert>;

  const current = listing;

  async function decide(action: 'approve' | 'reject' | 'takedown', body?: unknown) {
    setPending(true);
    setErrors({});
    const res = await fetchDecision(current, action, body);
    setPending(false);
    if (res.ok) {
      setListing(res.data);
      setMode(undefined);
      setNotice({
        tone: 'success',
        text: action === 'approve' ? t.approved : action === 'reject' ? t.rejected : t.takenDown,
      });
      return;
    }
    if (res.problem.code === 'VERSION_CONFLICT') {
      await load();
      setMode(undefined);
      setNotice({ tone: 'warning', text: t.conflict });
      return;
    }
    setErrors(fieldErrors(res.problem));
    setNotice({ tone: 'danger', text: problemMessage(res.problem) });
  }

  function submitReason(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const note = String(fd.get('note') ?? '').trim();
    void decide(mode!, {
      reasonCode: String(fd.get('reasonCode')) as ListingRejectionReason,
      ...(note && { note }),
    });
  }

  const v = current.vehicle;
  const e = tl.enums;
  const damaged = current.damages.filter((d) => d.state !== 'ORIGINAL');
  const rows: [string, string][] = [
    [tl.brand, v.brand?.name ?? '—'],
    [tl.model, v.model?.name ?? '—'],
    [tl.trim, v.trim?.name ?? '—'],
    [tl.modelYear, String(v.modelYear)],
    [tl.mileageKm, `${kmFmt.format(v.mileageKm)} km`],
    [tl.fuelType, e.fuelType![v.fuelType] ?? v.fuelType],
    [tl.transmission, e.transmission![v.transmission] ?? v.transmission],
    [tl.bodyType, e.bodyType![v.bodyType] ?? v.bodyType],
    [tl.price, current.price === null ? '—' : priceFmt.format(current.price)],
    [`${tl.city} / ${tl.district}`, [current.city, current.district].filter(Boolean).join(' / ')],
  ];
  const s = current.seller;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/yonetim/moderasyon" className="text-sm underline">
          ← {t.back}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={statusTone(current.status)}>{tl.statuses[current.status]}</Badge>
        {current.vehicle.catalogIsDemo && <Badge tone="demo">{tl.demoCatalog}</Badge>}
        {current.publishedAt && current.status === 'PENDING_APPROVAL' && (
          <Badge tone="warning">{t.republish}</Badge>
        )}
      </div>

      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      {current.duplicateVin.length > 0 && (
        <Alert tone="danger">
          <strong className="block">{t.duplicateVin}</strong>
          {t.duplicateVinBody(current.duplicateVin.length)}
          <ul className="mt-1">
            {current.duplicateVin.map((d) => (
              <li key={d.listingId}>
                <Link href={`/yonetim/moderasyon/${d.listingId}`} className="underline">
                  {t.duplicateVinLink} ({tl.statuses[d.status]})
                </Link>
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {current.previousRejections > 0 && (
        <Alert tone="warning">{t.previousRejections(current.previousRejections)}</Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{current.title ?? tl.untitled}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {rows.map(([k, val]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-border py-1">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-medium">{val || '—'}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="mod-seller" className="flex flex-col gap-1 text-sm">
            <h2 id="mod-seller" className="text-base font-semibold">
              {t.seller}
            </h2>
            <p>
              {s.type === 'DEALER'
                ? `${t.sellerDealer}: ${s.organizationName ?? '—'}`
                : t.sellerIndividual}
              {' · '}
              {s.name} · {t.memberSince}: {dateFmt.format(new Date(s.memberSince))}
            </p>
            {s.organizationVerified === false && <Badge tone="danger">{t.orgUnverified}</Badge>}
          </section>

          <section aria-labelledby="mod-photos" className="flex flex-col gap-2">
            <h2 id="mod-photos" className="text-base font-semibold">
              {t.photos}
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {current.images
                .filter((i) => i.status === 'READY' && i.urls)
                .map((img, idx) => (
                  <li key={img.id} className="overflow-hidden rounded-md border border-border">
                    <a href={img.urls!.large} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.urls!.card}
                        alt={tl.photoAlt(idx + 1)}
                        className="aspect-[4/3] w-full object-cover"
                      />
                    </a>
                  </li>
                ))}
            </ul>
          </section>

          <section aria-labelledby="mod-text" className="flex flex-col gap-1 text-sm">
            <h2 id="mod-text" className="text-base font-semibold">
              {t.listingText}
            </h2>
            <p className="whitespace-pre-line">{current.description ?? t.noDescription}</p>
          </section>

          <section aria-labelledby="mod-damages" className="flex flex-col gap-1 text-sm">
            <h2 id="mod-damages" className="text-base font-semibold">
              {t.damages}
            </h2>
            {damaged.length === 0 ? (
              <p>{t.allOriginal}</p>
            ) : (
              <ul>
                {damaged.map((d) => (
                  <li key={d.part}>
                    • {e.damagePart![d.part] ?? d.part}: {e.damageState![d.state] ?? d.state}
                    {d.note && ` — ${d.note}`}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-muted-foreground">{t.features(current.featureIds.length)}</p>
          </section>

          {current.missingFields.length > 0 && (
            <Alert tone="warning">
              <strong className="block">{t.missing}</strong>
              {current.missingFields.map((f) => tl.missing[f]?.[0] ?? f).join(', ')}
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.decisionTitle}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {current.status !== 'PENDING_APPROVAL' && current.status !== 'ACTIVE' ? (
            <p className="text-sm text-muted-foreground">{t.noDecision}</p>
          ) : mode ? (
            <form onSubmit={submitReason} className="flex flex-col gap-4" noValidate>
              <SelectField
                label={t.reasonCode}
                name="reasonCode"
                options={REASON_OPTIONS}
                required
                error={errors.reasonCode}
              />
              <TextareaField
                label={t.note}
                name="note"
                hint={t.noteHint}
                maxLength={1000}
                rows={3}
                error={errors.note}
              />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={pending}>
                  {mode === 'reject' ? t.confirmReject : t.confirmTakedown}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setMode(undefined)}>
                  {t.cancel}
                </Button>
              </div>
            </form>
          ) : current.status === 'PENDING_APPROVAL' ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={pending || current.missingFields.length > 0}
                onClick={() => void decide('approve')}
              >
                {t.approve}
              </Button>
              <Button type="button" variant="outline" onClick={() => setMode('reject')}>
                {t.reject}
              </Button>
            </div>
          ) : (
            <div>
              <Button type="button" variant="outline" onClick={() => setMode('takedown')}>
                {t.takedown}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function fetchDecision(listing: ModerationListing, action: string, body?: unknown) {
  return api<ModerationListing>('POST', `/admin/listings/${listing.id}/${action}`, body, {
    ifMatch: listing.version,
  });
}
