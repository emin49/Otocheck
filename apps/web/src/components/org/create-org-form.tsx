'use client';

import { Alert, Button, TextField } from '@otocheck/ui';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { api, fieldErrors, notifyAuthChanged, problemMessage } from '@/lib/api-client';
import { useHydrated } from '@/lib/use-hydrated';
import { tr } from '@/i18n/tr';

const t = tr.org;
const OPTIONAL = ['mersisNumber', 'phone', 'email', 'description'];

export function CreateOrgForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body: Record<string, string> = {};
    for (const [k, v] of new FormData(e.currentTarget)) {
      const value = String(v).trim();
      if (value || !OPTIONAL.includes(k)) body[k] = value;
    }
    setPending(true);
    setFormError(undefined);
    const res = await api<{ id: string }>('POST', '/organizations', body);
    setPending(false);
    if (res.ok) {
      notifyAuthChanged();
      router.push(`/galeri/${res.data.id}`);
      return;
    }
    if (res.status === 401) return router.push('/giris?returnTo=/galeri/olustur');
    setErrors(fieldErrors(res.problem));
    if (!res.problem.errors?.length) setFormError(problemMessage(res.problem));
  }

  const field = (name: string, label: string, extra: Record<string, unknown> = {}) => (
    <TextField name={name} label={label} error={errors[name]} {...extra} />
  );

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && <Alert tone="danger">{formError}</Alert>}
      {field('legalName', t.legalName, { required: true, autoComplete: 'organization' })}
      {field('displayName', t.displayName, { required: true, hint: t.displayNameHint })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('taxNumber', t.taxNumber, {
          required: true,
          inputMode: 'numeric',
          hint: t.taxNumberHint,
        })}
        {field('taxOffice', t.taxOffice, { required: true })}
      </div>
      {field('mersisNumber', t.mersisNumber, { inputMode: 'numeric' })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('phone', t.phone, { type: 'tel', autoComplete: 'tel' })}
        {field('email', t.email, { type: 'email' })}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {field('city', t.city, { required: true })}
        {field('district', t.district, { required: true })}
      </div>
      {field('addressLine', t.addressLine, { required: true, autoComplete: 'street-address' })}
      {field('description', t.description)}
      <Button type="submit" disabled={pending || !hydrated}>
        {pending ? t.creating : t.create}
      </Button>
    </form>
  );
}
