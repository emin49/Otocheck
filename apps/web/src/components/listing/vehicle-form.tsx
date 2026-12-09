'use client';

import {
  BODY_TYPES,
  DRIVETRAINS,
  FUEL_TYPES,
  maxModelYear,
  MIN_MODEL_YEAR,
  TRANSMISSIONS,
  VEHICLE_CONDITIONS,
} from '@otocheck/shared';
import { Alert, Badge, Button, CheckboxField, SelectField, TextField } from '@otocheck/ui';
import { type FormEvent, useEffect, useState } from 'react';
import { api, fieldErrors, problemMessage, type ApiResult } from '@/lib/api-client';
import type { CatalogItem, CatalogModel, CatalogTrim, VehicleView } from '@/lib/listing-types';
import { useHydrated } from '@/lib/use-hydrated';
import { tr } from '@/i18n/tr';

const t = tr.listing;
const enumOptions = (values: readonly string[], labels: Record<string, string>) =>
  values.map((v) => ({ value: v, label: labels[v] ?? v }));
const YEARS = Array.from({ length: maxModelYear() - MIN_MODEL_YEAR + 1 }, (_, i) => {
  const y = String(maxModelYear() - i);
  return { value: y, label: y };
});

interface State {
  brandId: string;
  modelId: string;
  trimId: string;
  modelYear: string;
  mileageKm: string;
  fuelType: string;
  transmission: string;
  bodyType: string;
  drivetrain: string;
  engineCc: string;
  powerHp: string;
  color: string;
  condition: string;
  declaredDamageRecordAmount: string;
  vin: string;
  plate: string;
  clearVin: boolean;
  clearPlate: boolean;
}

const str = (v: number | string | null | undefined) =>
  v === null || v === undefined ? '' : String(v);

function initialState(v?: VehicleView): State {
  return {
    brandId: v?.brand?.id ?? '',
    modelId: v?.model?.id ?? '',
    trimId: v?.trimId ?? '',
    modelYear: str(v?.modelYear),
    mileageKm: str(v?.mileageKm),
    fuelType: v?.fuelType ?? '',
    transmission: v?.transmission ?? '',
    bodyType: v?.bodyType ?? '',
    drivetrain: v?.drivetrain ?? '',
    engineCc: str(v?.engineCc),
    powerHp: str(v?.powerHp),
    color: v?.color ?? '',
    condition: v?.condition ?? '',
    declaredDamageRecordAmount: str(v?.declaredDamageRecordAmount),
    vin: '',
    plate: '',
    clearVin: false,
    clearPlate: false,
  };
}

/** Sayısal alan: boş → null; sayı değilse ham metin gönderilir ve API alan hatası döner. */
const toNum = (s: string) => {
  const trimmed = s.trim().replace(/\./g, '').replace(',', '.');
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : s;
};

export interface PublisherOption {
  value: string;
  label: string;
}

/**
 * Araç kimliği + teknik bilgiler (FR-020/021/022/025). Hem yeni ilan oluşturmada
 * hem sihirbazın ilk adımında kullanılır. VIN/plaka yalnızca yazılır: kayıtlı değer
 * gösterilmez, boş bırakılırsa korunur.
 */
export function VehicleForm({
  initial,
  hasVin = false,
  hasPlate = false,
  publishers,
  allowSelf = true,
  submitLabel,
  onSubmit,
}: {
  initial?: VehicleView;
  hasVin?: boolean;
  hasPlate?: boolean;
  /** Yeni ilan: kendi adına / galeri adına seçimi. */
  publishers?: PublisherOption[];
  /** false: kullanıcı bireysel ilan veremez (ör. kurumsal hesap); galeri seçimi zorunlu. */
  allowSelf?: boolean;
  submitLabel: string;
  onSubmit: (body: {
    organizationId?: string;
    vehicle: Record<string, unknown>;
  }) => Promise<ApiResult<unknown>>;
}) {
  const hydrated = useHydrated();
  const [s, setS] = useState<State>(() => initialState(initial));
  const [publisher, setPublisher] = useState(() =>
    allowSelf ? '' : (publishers?.[0]?.value ?? ''),
  );
  const [brands, setBrands] = useState<CatalogItem[]>([]);
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [trims, setTrims] = useState<CatalogTrim[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);

  const set = (patch: Partial<State>) => setS((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    let active = true;
    void api<CatalogItem[]>('GET', '/catalog/brands').then((r) => {
      if (active && r.ok) setBrands(r.data);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!s.brandId) return;
    void api<CatalogModel[]>('GET', `/catalog/brands/${s.brandId}/models`).then((r) => {
      if (active) setModels(r.ok ? r.data : []);
    });
    return () => {
      active = false;
    };
  }, [s.brandId]);

  useEffect(() => {
    let active = true;
    if (!s.modelId || !s.modelYear) return;
    void api<CatalogTrim[]>('GET', `/catalog/models/${s.modelId}/trims?year=${s.modelYear}`).then(
      (r) => {
        if (active) setTrims(r.ok ? r.data : []);
      },
    );
    return () => {
      active = false;
    };
  }, [s.modelId, s.modelYear]);

  const visibleModels = s.brandId ? models : [];
  const visibleTrims = s.modelId && s.modelYear ? trims : [];
  const selectedBrand = brands.find((b) => b.id === s.brandId);
  const isDemo =
    selectedBrand?.isDemo ||
    visibleModels.find((m) => m.id === s.modelId)?.isDemo ||
    initial?.catalogIsDemo;

  function chooseTrim(trimId: string) {
    const trim = visibleTrims.find((x) => x.id === trimId);
    // Katalog verisi teknik alanları önerir; kullanıcı değiştirebilir.
    set({
      trimId,
      ...(trim && {
        fuelType: trim.fuelType,
        transmission: trim.transmission,
        drivetrain: trim.drivetrain ?? s.drivetrain,
        engineCc: str(trim.engineCc ?? toNum(s.engineCc)),
        powerHp: str(trim.powerHp ?? toNum(s.powerHp)),
      }),
    });
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const vehicle: Record<string, unknown> = {
      trimId: s.trimId || null,
      modelYear: toNum(s.modelYear),
      mileageKm: toNum(s.mileageKm),
      fuelType: s.fuelType || undefined,
      transmission: s.transmission || undefined,
      bodyType: s.bodyType || undefined,
      drivetrain: s.drivetrain || null,
      engineCc: toNum(s.engineCc),
      powerHp: toNum(s.powerHp),
      color: s.color.trim() || null,
      condition: s.condition || null,
      declaredDamageRecordAmount: toNum(s.declaredDamageRecordAmount),
    };
    if (s.vin.trim()) vehicle.vin = s.vin.trim();
    else if (s.clearVin) vehicle.vin = null;
    if (s.plate.trim()) vehicle.plate = s.plate.trim();
    else if (s.clearPlate) vehicle.plate = null;

    setPending(true);
    setFormError(undefined);
    const res = await onSubmit({ ...(publisher && { organizationId: publisher }), vehicle });
    setPending(false);
    if (res.ok) {
      setErrors({});
      set({ vin: '', plate: '', clearVin: false, clearPlate: false });
      return;
    }
    const fe = fieldErrors(res.problem);
    // API alanları "vehicle.x" (oluşturma) veya "x" (PUT) olarak döner
    setErrors(
      Object.fromEntries(Object.entries(fe).map(([k, v]) => [k.replace(/^vehicle\./, ''), v])),
    );
    if (!res.problem.errors?.length) setFormError(problemMessage(res.problem));
  }

  const num = (name: keyof State, label: string, extra: Record<string, unknown> = {}) => (
    <TextField
      name={name}
      label={label}
      inputMode="numeric"
      value={s[name] as string}
      onChange={(e) => set({ [name]: e.target.value })}
      error={errors[name]}
      {...extra}
    />
  );
  const sel = (
    name: keyof State,
    label: string,
    values: readonly string[],
    labels: Record<string, string>,
    extra: Record<string, unknown> = {},
  ) => (
    <SelectField
      name={name}
      label={label}
      value={s[name] as string}
      onChange={(e) => set({ [name]: e.target.value })}
      options={enumOptions(values, labels)}
      placeholder={t.choose}
      error={errors[name]}
      {...extra}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <form method="post" onSubmit={submit} noValidate className="flex flex-col gap-5">
        {formError && <Alert tone="danger">{formError}</Alert>}
        {publishers && publishers.length > 0 && (
          <SelectField
            name="organizationId"
            label={t.publisher}
            hint={t.publisherHint}
            value={publisher}
            onChange={(e) => setPublisher(e.target.value)}
            options={publishers}
            placeholder={allowSelf ? t.publisherSelf : undefined}
          />
        )}

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-2 flex items-center gap-2 text-base font-semibold">
            {t.steps.vehicle}
            {isDemo && (
              <Badge tone="demo" title={t.demoCatalogHint}>
                {t.demoCatalog}
              </Badge>
            )}
          </legend>
          {isDemo && <p className="text-xs text-muted-foreground">{t.demoCatalogHint}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              name="brandId"
              label={t.brand}
              value={s.brandId}
              onChange={(e) => {
                set({ brandId: e.target.value, modelId: '', trimId: '' });
                setModels([]);
                setTrims([]);
              }}
              options={brands.map((b) => ({ value: b.id, label: b.name }))}
              placeholder={t.choose}
            />
            <SelectField
              name="modelId"
              label={t.model}
              value={s.modelId}
              disabled={!s.brandId}
              onChange={(e) => {
                const m = visibleModels.find((x) => x.id === e.target.value);
                set({
                  modelId: e.target.value,
                  trimId: '',
                  ...(m && !s.bodyType && { bodyType: m.bodyType }),
                });
                setTrims([]);
              }}
              options={visibleModels.map((m) => ({ value: m.id, label: m.name }))}
              placeholder={s.brandId ? t.choose : t.chooseBrandFirst}
            />
            <SelectField
              name="modelYear"
              label={t.modelYear}
              value={s.modelYear}
              onChange={(e) => set({ modelYear: e.target.value, trimId: '' })}
              options={YEARS}
              placeholder={t.choose}
              error={errors.modelYear}
              required
            />
            <SelectField
              name="trimId"
              label={t.trim}
              value={s.trimId}
              disabled={!s.modelId || !s.modelYear}
              onChange={(e) => chooseTrim(e.target.value)}
              options={visibleTrims.map((x) => ({ value: x.id, label: x.name }))}
              placeholder={s.modelId && s.modelYear ? t.choose : t.chooseModelFirst}
              hint={s.modelId && s.modelYear && visibleTrims.length === 0 ? t.noTrims : undefined}
              error={errors.trimId}
            />
          </div>
          <div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="px-0 text-navy-700 underline underline-offset-2"
              aria-expanded={requestOpen}
              onClick={() => setRequestOpen((o) => !o)}
            >
              {t.notInCatalog}
            </Button>
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          {num('mileageKm', t.mileageKm, { required: true })}
          {sel('bodyType', t.bodyType, BODY_TYPES, tr.listing.enums.bodyType!, { required: true })}
          {sel('fuelType', t.fuelType, FUEL_TYPES, tr.listing.enums.fuelType!, { required: true })}
          {sel('transmission', t.transmission, TRANSMISSIONS, tr.listing.enums.transmission!, {
            required: true,
          })}
          {sel('drivetrain', t.drivetrain, DRIVETRAINS, tr.listing.enums.drivetrain!)}
          {sel('condition', t.condition, VEHICLE_CONDITIONS, tr.listing.enums.condition!)}
          {num('engineCc', t.engineCc)}
          {num('powerHp', t.powerHp)}
          <TextField
            name="color"
            label={t.color}
            value={s.color}
            onChange={(e) => set({ color: e.target.value })}
            error={errors.color}
          />
          {num('declaredDamageRecordAmount', t.declaredDamageRecordAmount, {
            hint: t.declaredDamageHint,
          })}
        </div>

        <fieldset className="flex flex-col gap-3 rounded-md border border-border p-4">
          <legend className="px-1 text-sm font-semibold">{t.privateTitle}</legend>
          <p className="text-xs text-muted-foreground">{t.privateBody}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <TextField
                name="vin"
                label={t.vin}
                hint={hasVin ? t.savedSecret : t.vinHint}
                autoComplete="off"
                spellCheck={false}
                maxLength={17}
                value={s.vin}
                onChange={(e) => set({ vin: e.target.value })}
                error={errors.vin}
              />
              {hasVin && (
                <CheckboxField
                  label={t.clearSecret}
                  checked={s.clearVin}
                  onChange={(e) => set({ clearVin: e.target.checked })}
                />
              )}
            </div>
            <div className="flex flex-col gap-2">
              <TextField
                name="plate"
                label={t.plate}
                hint={hasPlate ? t.savedSecret : t.plateHint}
                autoComplete="off"
                value={s.plate}
                onChange={(e) => set({ plate: e.target.value })}
                error={errors.plate}
              />
              {hasPlate && (
                <CheckboxField
                  label={t.clearSecret}
                  checked={s.clearPlate}
                  onChange={(e) => set({ clearPlate: e.target.checked })}
                />
              )}
            </div>
          </div>
        </fieldset>

        <Button type="submit" disabled={pending || !hydrated} className="self-start">
          {pending ? t.saving : submitLabel}
        </Button>
      </form>
      {requestOpen && (
        <CatalogRequestForm defaultBrand={selectedBrand?.name ?? ''} year={s.modelYear} />
      )}
    </div>
  );
}

/** AC-038: katalogda olmayan araç için talep. Ayrı form: iç içe form HTML'de geçersizdir. */
function CatalogRequestForm({ defaultBrand, year }: { defaultBrand: string; year: string }) {
  const hydrated = useHydrated();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [pending, setPending] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body: Record<string, unknown> = {
      brand: String(fd.get('brand') ?? '').trim(),
      model: String(fd.get('model') ?? '').trim(),
    };
    const trim = String(fd.get('trim') ?? '').trim();
    const note = String(fd.get('note') ?? '').trim();
    if (trim) body.trim = trim;
    if (note) body.note = note;
    if (year) body.modelYear = Number(year);
    setPending(true);
    const res = await api('POST', '/catalog/requests', body);
    setPending(false);
    if (res.ok) {
      setErrors({});
      setResult({ tone: 'success', text: t.catalogRequestSent });
      form.reset();
      return;
    }
    setErrors(fieldErrors(res.problem));
    setResult({ tone: 'danger', text: problemMessage(res.problem) });
  }

  return (
    <form
      method="post"
      onSubmit={submit}
      noValidate
      aria-label={t.catalogRequestTitle}
      className="flex flex-col gap-3 rounded-md border border-border bg-muted/40 p-4"
    >
      <h3 className="text-sm font-semibold">{t.catalogRequestTitle}</h3>
      <p className="text-xs text-muted-foreground">{t.catalogRequestBody}</p>
      {result && <Alert tone={result.tone}>{result.text}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          name="brand"
          label={t.brand}
          defaultValue={defaultBrand}
          required
          error={errors.brand}
        />
        <TextField name="model" label={t.model} required error={errors.model} />
        <TextField name="trim" label={t.trimNote} error={errors.trim} />
        <TextField name="note" label={t.note} error={errors.note} />
      </div>
      <Button
        type="submit"
        variant="outline"
        disabled={pending || !hydrated}
        className="self-start"
      >
        {pending ? t.saving : t.catalogRequestSend}
      </Button>
    </form>
  );
}
