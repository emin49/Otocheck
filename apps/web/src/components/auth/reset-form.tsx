'use client';

import { Alert, Button, TextField } from '@otocheck/ui';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { api, fieldErrors, notifyAuthChanged, problemMessage } from '@/lib/api-client';
import { useHydrated } from '@/lib/use-hydrated';
import { tr } from '@/i18n/tr';

const t = tr.auth.reset;

export function ResetForm({ token }: { token?: string }) {
  const hydrated = useHydrated();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) return <Alert tone="danger">{t.missingToken}</Alert>;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPending(true);
    setFormError(undefined);
    const res = await api('POST', '/auth/password/reset', {
      token,
      newPassword: String(f.get('newPassword') ?? ''),
    });
    setPending(false);
    if (res.ok) {
      notifyAuthChanged();
      return setDone(true);
    }
    setErrors(fieldErrors(res.problem));
    if (!res.problem.errors?.length) setFormError(problemMessage(res.problem));
  }

  if (done) {
    return (
      <>
        <Alert tone="success">{t.done}</Alert>
        <Button asChild>
          <Link href="/giris">{t.goLogin}</Link>
        </Button>
      </>
    );
  }
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && <Alert tone="danger">{formError}</Alert>}
      <TextField
        name="newPassword"
        type="password"
        label={t.password}
        autoComplete="new-password"
        hint={tr.auth.register.passwordHint}
        required
        minLength={10}
        error={errors.newPassword}
      />
      <Button type="submit" disabled={pending || !hydrated}>
        {pending ? t.submitting : t.submit}
      </Button>
    </form>
  );
}
