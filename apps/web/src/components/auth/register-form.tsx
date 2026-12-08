'use client';

import { Alert, Button, CheckboxField, TextField } from '@otocheck/ui';
import { LEGAL_SLUGS } from '@otocheck/shared';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { api, fieldErrors, problemMessage } from '@/lib/api-client';
import { useHydrated } from '@/lib/use-hydrated';
import { tr } from '@/i18n/tr';

const t = tr.auth.register;

function LegalLink({ type, children }: { type: keyof typeof LEGAL_SLUGS; children: string }) {
  return (
    <Link
      href={`/yasal/${LEGAL_SLUGS[type]}`}
      target="_blank"
      className="font-medium text-turquoise-700 underline underline-offset-2"
    >
      {children}
    </Link>
  );
}

export function RegisterForm({ mailpitUrl }: { mailpitUrl?: string }) {
  const hydrated = useHydrated();
  const [accountType, setAccountType] = useState<'INDIVIDUAL' | 'CORPORATE'>('INDIVIDUAL');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPending(true);
    setFormError(undefined);
    const res = await api('POST', '/auth/register', {
      accountType,
      firstName: String(f.get('firstName') ?? ''),
      lastName: String(f.get('lastName') ?? ''),
      email: String(f.get('email') ?? ''),
      password: String(f.get('password') ?? ''),
      consents: {
        kvkkNotice: f.get('kvkkNotice') === 'on',
        termsOfUse: f.get('termsOfUse') === 'on',
        commercialMessage: f.get('commercialMessage') === 'on',
      },
    });
    setPending(false);
    if (res.ok) {
      setDone(true);
      return;
    }
    setErrors(fieldErrors(res.problem));
    if (!res.problem.errors?.length) setFormError(problemMessage(res.problem));
  }

  if (done) {
    return (
      <div className="flex flex-col gap-3">
        <Alert tone="success">
          <p className="font-semibold">{t.successTitle}</p>
          <p>{t.successBody}</p>
        </Alert>
        {accountType === 'CORPORATE' && <Alert>{t.corporateNext}</Alert>}
        {mailpitUrl && (
          <p className="text-xs text-muted-foreground">
            {t.devMailHint}{' '}
            <a href={mailpitUrl} className="underline" target="_blank" rel="noreferrer">
              {mailpitUrl}
            </a>
          </p>
        )}
      </div>
    );
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && <Alert tone="danger">{formError}</Alert>}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{t.accountType}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['INDIVIDUAL', t.individual, t.individualHint],
              ['CORPORATE', t.corporate, t.corporateHint],
            ] as const
          ).map(([value, label, hint]) => (
            <label
              key={value}
              className="flex cursor-pointer flex-col gap-0.5 rounded-md border border-border p-3 text-sm has-[:checked]:border-navy-900 has-[:checked]:bg-navy-50"
            >
              <span className="flex items-center gap-2 font-medium">
                <input
                  type="radio"
                  name="accountType"
                  value={value}
                  checked={accountType === value}
                  onChange={() => setAccountType(value)}
                  className="accent-navy-900"
                />
                {label}
              </span>
              <span className="text-xs text-muted-foreground">{hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          name="firstName"
          label={t.firstName}
          autoComplete="given-name"
          required
          error={errors.firstName}
        />
        <TextField
          name="lastName"
          label={t.lastName}
          autoComplete="family-name"
          required
          error={errors.lastName}
        />
      </div>
      <TextField
        name="email"
        type="email"
        label={t.email}
        autoComplete="email"
        required
        error={errors.email}
      />
      <TextField
        name="password"
        type="password"
        label={t.password}
        autoComplete="new-password"
        hint={t.passwordHint}
        required
        minLength={10}
        error={errors.password}
      />
      <div className="flex flex-col gap-2">
        <CheckboxField
          name="kvkkNotice"
          error={errors['consents.kvkkNotice']}
          label={
            <>
              <LegalLink type="KVKK_NOTICE">{t.kvkkLink}</LegalLink>
              {t.kvkkSuffix}
            </>
          }
        />
        <CheckboxField
          name="termsOfUse"
          error={errors['consents.termsOfUse']}
          label={
            <>
              <LegalLink type="TERMS_OF_USE">{t.termsLink}</LegalLink>
              {t.termsSuffix}
            </>
          }
        />
        <CheckboxField
          name="commercialMessage"
          label={
            <>
              <LegalLink type="COMMERCIAL_MESSAGE">{t.commercialLink}</LegalLink>
              {t.commercialSuffix}
            </>
          }
        />
      </div>
      <Button type="submit" disabled={pending || !hydrated}>
        {pending ? t.submitting : t.submit}
      </Button>
    </form>
  );
}
