'use client';

import { DAMAGE_PARTS, DAMAGE_STATES, TR_CITIES, type ListingStatus } from '@otocheck/shared';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CheckboxField,
  cn,
  SelectField,
  Skeleton,
  TextareaField,
  TextField,
} from '@otocheck/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { api, type ApiResult, fieldErrors, problemMessage } from '@/lib/api-client';
import {
  type CatalogFeature,
  kmFmt,
  type ManagedListing,
  type MeWithMemberships,
  priceFmt,
  WIZARD_STEPS,
  type WizardStep,
} from '@/lib/listing-types';
import { useHydrated } from '@/lib/use-hydrated';
import { tr } from '@/i18n/tr';
import { PhotoManager } from './photo-manager';
import { VehicleForm } from './vehicle-form';

const t = tr.listing;

/** Sunucudaki `wizardStep` (1..6) ↔ adım adı. */
const stepIndex = (s: WizardStep) => WIZARD_STEPS.indexOf(s) + 1;
const stepAt = (n: number): WizardStep =>
  WIZARD_STEPS[Math.min(Math.max(n, 1), WIZARD_STEPS.length) - 1]!;

type Save = (
  method: string,
  path: string,
  body: unknown,
  nextStep?: WizardStep,
) => Promise<ApiResult<ManagedListing>>;

export function statusTone(status: ListingStatus) {
  return status === 'ACTIVE'
    ? 'success'
    : status === 'REJECTED'
      ? 'danger'
      : status === 'PENDING_APPROVAL'
        ? 'warning'
        : 'neutral';
}

/**
 * İlan sihirbazı (FR-020, AC-040): her adım DRAFT ilana kaydedilir ve sunucudaki
 * `wizardStep` güncellenir; sayfa yenilendiğinde kaldığı adımdan devam eder.
 * Tüm yazmalar If-Match ile sürüm kontrollüdür.
 */
export function ListingWizard({ id }: { id: string }) {
  const router = useRouter();
  const [listing, setListing] = useState<ManagedListing | null>();
  const [step, setStep] = useState<WizardStep>();
  // Kayıt sürerken kullanıcı başka adıma geçtiyse, kayıt bitince onu zorla ilerletmeyiz.
  const stepRef = useRef<WizardStep | undefined>(undefined);
  useEffect(() => {
    stepRef.current = step;
  }, [step]);
  const [canSetPrice, setCanSetPrice] = useState(true);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger' | 'warning'; text: string }>();

  const apply = useCallback((res: ApiResult<ManagedListing>, initial = false) => {
    if (!res.ok) {
      setListing(null);
      return;
    }
    setListing(res.data);
    if (initial) setStep(stepAt(res.data.wizardStep));
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      api<ManagedListing>('GET', `/listings/${id}`),
      api<MeWithMemberships>('GET', '/me'),
    ]).then(([l, me]) => {
      if (!active) return;
      if (l.status === 401 || me.status === 401) {
        router.push(`/giris?returnTo=/ilan/${id}/duzenle`);
        return;
      }
      if (l.ok && !l.data.managed) {
        setListing(null);
        return;
      }
      apply(l, true);
      if (l.ok && me.ok && l.data.organizationId) {
        const m = me.data.memberships.find((x) => x.organizationId === l.data.organizationId);
        setCanSetPrice(Boolean(m?.permissions.includes('org.price.change')));
      }
    });
    return () => {
      active = false;
    };
  }, [id, apply, router]);

  const reload = useCallback(async () => {
    apply(await api<ManagedListing>('GET', `/listings/${id}`));
  }, [apply, id]);

  /** Kaydet → (gerekirse) wizardStep ilerlet → bir sonraki adıma geç. */
  const save: Save = async (method, path, body, nextStep) => {
    if (!listing) throw new Error('listing not loaded');
    const fromStep = stepRef.current;
    setNotice(undefined);
    let res = await api<ManagedListing>(method, path, body, { ifMatch: listing.version });
    if (!res.ok) {
      if (res.problem.code === 'VERSION_CONFLICT') {
        await reload();
        setNotice({ tone: 'warning', text: t.versionConflict });
      }
      return res;
    }
    if (nextStep && stepIndex(nextStep) > res.data.wizardStep && res.data.status === 'DRAFT') {
      const advanced = await api<ManagedListing>(
        'PATCH',
        `/listings/${id}`,
        { wizardStep: stepIndex(nextStep) },
        { ifMatch: res.data.version },
      );
      if (advanced.ok) res = advanced;
    }
    setListing(res.data);
    if (stepRef.current !== fromStep) return res;
    if (nextStep) setStep(nextStep);
    else setNotice({ tone: 'success', text: t.saved });
    window.scrollTo({ top: 0 });
    return res;
  };

  if (listing === undefined || step === undefined) {
    return listing === null ? (
      <Alert tone="danger">{t.notFound}</Alert>
    ) : (
      <div className="flex flex-col gap-3" aria-busy="true">
        <span className="sr-only">{t.loading}</span>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (listing === null) return <Alert tone="danger">{t.notFound}</Alert>;

  const editable = listing.status === 'DRAFT' || listing.status === 'ACTIVE';
  const next = (s: WizardStep) => stepAt(stepIndex(s) + 1);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={statusTone(listing.status)}>{t.statuses[listing.status]}</Badge>
        {listing.seller.organizationName && (
          <Badge tone="neutral">{listing.seller.organizationName}</Badge>
        )}
        {listing.vehicle.catalogIsDemo && (
          <Badge tone="demo" title={t.demoCatalogHint}>
            {t.demoCatalog}
          </Badge>
        )}
      </div>

      <nav aria-label={t.stepNav}>
        <ol className="flex flex-wrap gap-2">
          {WIZARD_STEPS.map((s, i) => {
            const missing = listing.missingFields.some((f) => t.missing[f]?.[1] === s);
            return (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => setStep(s)}
                  aria-current={s === step ? 'step' : undefined}
                  className={cn(
                    'rounded-full border px-3 py-1 text-sm',
                    s === step
                      ? 'border-navy-900 bg-navy-900 text-white'
                      : 'border-border hover:bg-muted',
                  )}
                >
                  {i + 1}. {t.steps[s]}
                  {missing && s !== step && (
                    <>
                      <span className="ml-1 text-danger" aria-hidden>
                        •
                      </span>
                      <span className="sr-only"> ({t.stepHasMissing})</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      {!editable && step !== 'review' && (
        <Alert tone="warning">
          {listing.status === 'PENDING_APPROVAL' ? t.notEditablePending : t.notEditableOther}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t.steps[step]}</CardTitle>
        </CardHeader>
        <CardContent>
          <fieldset disabled={!editable && step !== 'review'} className="contents">
            {step === 'vehicle' && (
              <VehicleForm
                key={listing.version}
                initial={listing.vehicle}
                hasVin={listing.hasVin}
                hasPlate={listing.hasPlate}
                submitLabel={t.saveAndNext}
                onSubmit={({ vehicle }) =>
                  save('PUT', `/listings/${id}/vehicle`, vehicle, next('vehicle'))
                }
              />
            )}
            {step === 'features' && (
              <FeaturesStep
                listing={listing}
                onSave={(b) => save('PUT', `/listings/${id}/features`, b, next('features'))}
              />
            )}
            {step === 'damages' && (
              <DamagesStep
                listing={listing}
                onSave={(b) => save('PUT', `/listings/${id}/damages`, b, next('damages'))}
              />
            )}
            {step === 'photos' && (
              <PhotosStep
                listing={listing}
                editable={editable}
                onChanged={setListing}
                onNext={() => setStep(next('photos'))}
              />
            )}
            {step === 'details' && (
              <DetailsStep
                listing={listing}
                canSetPrice={canSetPrice}
                onSave={(b) => save('PATCH', `/listings/${id}`, b, next('details'))}
              />
            )}
          </fieldset>
          {step === 'review' && (
            <ReviewStep
              listing={listing}
              onGoTo={setStep}
              onChanged={(l) => {
                setListing(l);
                setNotice(undefined);
              }}
              onDeleted={() => router.push('/ilanlarim')}
              onConflict={async () => {
                await reload();
                setNotice({ tone: 'warning', text: t.versionConflict });
              }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- adımlar

function useSubmitState() {
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  async function run(fn: () => Promise<ApiResult<unknown>>) {
    setPending(true);
    setFormError(undefined);
    const res = await fn();
    setPending(false);
    if (res.ok) {
      setErrors({});
      return;
    }
    setErrors(fieldErrors(res.problem));
    if (!res.problem.errors?.length) setFormError(problemMessage(res.problem));
  }
  return { hydrated, pending, errors, formError, run };
}

function FeaturesStep({
  listing,
  onSave,
}: {
  listing: ManagedListing;
  onSave: (body: { featureIds: string[] }) => Promise<ApiResult<unknown>>;
}) {
  const st = useSubmitState();
  const [features, setFeatures] = useState<CatalogFeature[]>();
  const [selected, setSelected] = useState(() => new Set(listing.featureIds));

  useEffect(() => {
    let active = true;
    void api<CatalogFeature[]>('GET', '/catalog/features').then((r) => {
      if (active) setFeatures(r.ok ? r.data : []);
    });
    return () => {
      active = false;
    };
  }, []);

  const groups = Object.entries(
    (features ?? []).reduce<Record<string, CatalogFeature[]>>((acc, f) => {
      (acc[f.category] ??= []).push(f);
      return acc;
    }, {}),
  );

  return (
    <form
      method="post"
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void st.run(() => onSave({ featureIds: [...selected] }));
      }}
    >
      {st.formError && <Alert tone="danger">{st.formError}</Alert>}
      <p className="text-sm text-muted-foreground">{t.featuresHint}</p>
      {features === undefined && <Skeleton className="h-40 w-full" />}
      {groups.map(([category, items]) => (
        <fieldset key={category} className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">
            {t.featureCategories[category] ?? category}
          </legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((f) => (
              <CheckboxField
                key={f.id}
                label={f.name}
                checked={selected.has(f.id)}
                onChange={(e) =>
                  setSelected((prev) => {
                    const n = new Set(prev);
                    if (e.target.checked) n.add(f.id);
                    else n.delete(f.id);
                    return n;
                  })
                }
              />
            ))}
          </div>
        </fieldset>
      ))}
      <Button type="submit" disabled={st.pending || !st.hydrated} className="self-start">
        {st.pending ? t.saving : t.saveAndNext}
      </Button>
    </form>
  );
}

function DamagesStep({
  listing,
  onSave,
}: {
  listing: ManagedListing;
  onSave: (body: {
    damages: { part: string; state: string; note: string | null }[];
  }) => Promise<ApiResult<unknown>>;
}) {
  const st = useSubmitState();
  const [rows, setRows] = useState(() =>
    DAMAGE_PARTS.map((part) => {
      const d = listing.damages.find((x) => x.part === part);
      return { part, state: d?.state ?? 'ORIGINAL', note: d?.note ?? '' };
    }),
  );
  const update = (part: string, patch: Partial<{ state: string; note: string }>) =>
    setRows((prev) => prev.map((r) => (r.part === part ? { ...r, ...patch } : r)));
  const stateOptions = DAMAGE_STATES.map((v) => ({
    value: v,
    label: tr.listing.enums.damageState![v]!,
  }));

  return (
    <form
      method="post"
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void st.run(() =>
          onSave({ damages: rows.map((r) => ({ ...r, note: r.note.trim() || null })) }),
        );
      }}
    >
      {st.formError && <Alert tone="danger">{st.formError}</Alert>}
      <p className="text-sm text-muted-foreground">{t.damagesHint}</p>
      <div className="flex flex-col divide-y divide-border">
        {rows.map((r) => {
          const label = tr.listing.enums.damagePart![r.part]!;
          return (
            <div key={r.part} className="grid items-end gap-3 py-3 sm:grid-cols-[1fr_12rem_1fr]">
              <span className="text-sm font-medium sm:pb-2">{label}</span>
              <SelectField
                label={`${label}: durum`}
                className="[&>label]:sr-only"
                value={r.state}
                onChange={(e) => update(r.part, { state: e.target.value })}
                options={stateOptions}
              />
              <TextField
                label={`${label}: ${t.damageNote}`}
                className="[&>label]:sr-only"
                placeholder={t.damageNote}
                maxLength={200}
                value={r.note}
                onChange={(e) => update(r.part, { note: e.target.value })}
              />
            </div>
          );
        })}
      </div>
      <Button type="submit" disabled={st.pending || !st.hydrated} className="self-start">
        {st.pending ? t.saving : t.saveAndNext}
      </Button>
    </form>
  );
}

/** E-12a gelene kadar yalnızca bilgi verir; işlevsiz yükleme düğmesi gösterilmez. */
function PhotosStep({
  listing,
  editable,
  onChanged,
  onNext,
}: {
  listing: ManagedListing;
  editable: boolean;
  onChanged: (l: ManagedListing) => void;
  onNext: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <PhotoManager listing={listing} editable={editable} onChanged={onChanged} />
      <Button type="button" variant="outline" onClick={onNext} className="self-start">
        {t.steps.details} →
      </Button>
    </div>
  );
}

function DetailsStep({
  listing,
  canSetPrice,
  onSave,
}: {
  listing: ManagedListing;
  canSetPrice: boolean;
  onSave: (body: Record<string, unknown>) => Promise<ApiResult<unknown>>;
}) {
  const st = useSubmitState();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (k: string) => String(fd.get(k) ?? '').trim();
    const body: Record<string, unknown> = {
      title: text('title') || null,
      description: text('description') || null,
      city: text('city') || null,
      district: text('district') || null,
    };
    if (canSetPrice) {
      const raw = text('price').replace(/\./g, '').replace(',', '.');
      const n = Number(raw);
      body.price = raw === '' ? null : Number.isFinite(n) ? n : raw;
    }
    void st.run(() => onSave(body));
  }

  return (
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-4">
      {st.formError && <Alert tone="danger">{st.formError}</Alert>}
      <TextField
        name="title"
        label={t.title}
        maxLength={120}
        defaultValue={listing.title ?? ''}
        error={st.errors.title}
        required
      />
      <TextareaField
        name="description"
        label={t.description}
        maxLength={5000}
        rows={6}
        defaultValue={listing.description ?? ''}
        error={st.errors.description}
      />
      <TextField
        name="price"
        label={t.price}
        inputMode="decimal"
        defaultValue={listing.price === null ? '' : String(listing.price)}
        disabled={!canSetPrice}
        hint={canSetPrice ? t.priceHint : t.priceNoPermission}
        error={st.errors.price}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          name="city"
          label={t.city}
          defaultValue={listing.city ?? ''}
          options={[...TR_CITIES]
            .sort((a, b) => a.localeCompare(b, 'tr'))
            .map((c) => ({ value: c, label: c }))}
          placeholder={t.choose}
          error={st.errors.city}
          required
        />
        <TextField
          name="district"
          label={t.district}
          maxLength={60}
          defaultValue={listing.district ?? ''}
          error={st.errors.district}
          required
        />
      </div>
      <Button type="submit" disabled={st.pending || !st.hydrated} className="self-start">
        {st.pending ? t.saving : t.saveAndNext}
      </Button>
    </form>
  );
}

interface HistoryRow {
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  actor: 'YOU' | 'SYSTEM' | 'OTHER';
  createdAt: string;
}

const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });

function ReviewStep({
  listing,
  onGoTo,
  onChanged,
  onDeleted,
  onConflict,
}: {
  listing: ManagedListing;
  onGoTo: (s: WizardStep) => void;
  onChanged: (l: ManagedListing) => void;
  onDeleted: () => void;
  onConflict: () => Promise<void>;
}) {
  const hydrated = useHydrated();
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let active = true;
    void api<HistoryRow[]>('GET', `/listings/${listing.id}/status-history`).then((r) => {
      if (active && r.ok) setHistory(r.data);
    });
    return () => {
      active = false;
    };
  }, [listing.id, listing.status]);

  async function go(to: ListingStatus) {
    setPending(true);
    setError(undefined);
    const res = await api<ManagedListing>(
      'POST',
      `/listings/${listing.id}/transitions`,
      { to },
      { ifMatch: listing.version },
    );
    setPending(false);
    if (res.ok) return onChanged(res.data);
    if (res.problem.code === 'VERSION_CONFLICT') return onConflict();
    setError(problemMessage(res.problem));
  }

  async function remove() {
    setPending(true);
    const res = await api('DELETE', `/listings/${listing.id}`);
    setPending(false);
    if (res.ok) return onDeleted();
    setError(problemMessage(res.problem));
  }

  const v = listing.vehicle;
  const e = tr.listing.enums;
  const rows: [string, string][] = [
    [t.brand, v.brand?.name ?? t.noVehicle],
    [t.model, v.model?.name ?? '—'],
    [t.trim, v.trim?.name ?? '—'],
    [t.modelYear, String(v.modelYear)],
    [t.mileageKm, `${kmFmt.format(v.mileageKm)} km`],
    [t.fuelType, e.fuelType![v.fuelType] ?? v.fuelType],
    [t.transmission, e.transmission![v.transmission] ?? v.transmission],
    [t.bodyType, e.bodyType![v.bodyType] ?? v.bodyType],
    [t.price, listing.price === null ? '—' : priceFmt.format(listing.price)],
    [
      `${t.city} / ${t.district}`,
      [listing.city, listing.district].filter(Boolean).join(' / ') || '—',
    ],
    [t.privateSaved, listing.hasVin || listing.hasPlate ? t.privateYes : t.privateNo],
  ];

  return (
    <div className="flex flex-col gap-6">
      {error && <Alert tone="danger">{error}</Alert>}
      {listing.status === 'REJECTED' && listing.lastRejectionReason && (
        <Alert tone="danger">
          <strong>{t.rejectionReason}:</strong> {listing.lastRejectionReason}
        </Alert>
      )}

      <section aria-labelledby="review-title" className="flex flex-col gap-3">
        <h3 id="review-title" className="text-base font-semibold">
          {listing.title ?? t.untitled}
        </h3>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {rows.map(([k, val]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-border py-1">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-medium">{val}</dd>
            </div>
          ))}
        </dl>
      </section>

      {listing.status === 'DRAFT' && (
        <section aria-labelledby="missing-title" className="flex flex-col gap-2">
          <h3 id="missing-title" className="text-base font-semibold">
            {t.reviewTitle}
          </h3>
          {listing.missingFields.length === 0 ? (
            <Alert tone="success">{t.reviewReady}</Alert>
          ) : (
            <>
              <p className="text-sm">{t.reviewMissing}</p>
              <ul className="flex flex-col gap-1 text-sm">
                {listing.missingFields.map((f) => {
                  const [label, s] = t.missing[f] ?? [f, 'vehicle'];
                  return (
                    <li key={f} className="flex items-center justify-between gap-3">
                      <span>• {label}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onGoTo(s as WizardStep)}
                      >
                        {t.goToStep}: {t.steps[s as WizardStep]}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {listing.allowedTransitions.map((to) => (
          <Button
            key={to}
            type="button"
            variant={to === 'PENDING_APPROVAL' ? 'primary' : 'outline'}
            disabled={
              pending ||
              !hydrated ||
              (to === 'PENDING_APPROVAL' && listing.missingFields.length > 0)
            }
            onClick={() => void go(to)}
          >
            {to === 'DRAFT' && listing.status === 'PENDING_APPROVAL'
              ? t.withdrawFromPending
              : t.transitions[to]}
          </Button>
        ))}
        {listing.status === 'DRAFT' &&
          (confirmDelete ? (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              {t.deleteConfirm}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => void remove()}
              >
                {t.deleteDraft}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDelete(false)}
              >
                {t.back}
              </Button>
            </span>
          ) : (
            <Button
              type="button"
              variant="ghost"
              disabled={!hydrated}
              onClick={() => setConfirmDelete(true)}
            >
              {t.deleteDraft}
            </Button>
          ))}
      </div>

      {history.length > 0 && (
        <section aria-labelledby="history-title" className="flex flex-col gap-2">
          <h3 id="history-title" className="text-base font-semibold">
            {t.statusHistory}
          </h3>
          <ol className="flex flex-col gap-1 text-sm">
            {history.map((h, i) => (
              <li key={i} className="flex flex-wrap gap-x-2">
                <time dateTime={h.createdAt} className="text-muted-foreground">
                  {dateFmt.format(new Date(h.createdAt))}
                </time>
                <span>
                  {h.fromStatus ? `${t.statuses[h.fromStatus]} → ` : ''}
                  {t.statuses[h.toStatus]}
                </span>
                <span className="text-muted-foreground">
                  (
                  {h.actor === 'YOU'
                    ? t.actorYou
                    : h.actor === 'SYSTEM'
                      ? t.actorSystem
                      : t.actorOther}
                  )
                </span>
                {h.reason && <span>— {h.reason}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <p className="text-sm">
        <Link href="/ilanlarim" className="underline underline-offset-2">
          {t.myTitle}
        </Link>
      </p>
    </div>
  );
}
