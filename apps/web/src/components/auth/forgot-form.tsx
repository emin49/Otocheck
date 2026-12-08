'use client';

import { Alert, Button, TextField } from '@otocheck/ui';
import { type FormEvent, useState } from 'react';
import { api, fieldErrors, problemMessage } from '@/lib/api-client';
import { useHydrated } from '@/lib/use-hydrated';
import { tr } from '@/i18n/tr';

const t = tr.auth.forgot;

export function ForgotForm() {
  const hydrated = useHydrated();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPending(true);
    setFormError(undefined);
    const res = await api('POST', '/auth/password/forgot', { email: String(f.get('email') ?? '') });
    setPending(false);
    if (res.ok) return setDone(true);
    setErrors(fieldErrors(res.problem));
    if (!res.problem.errors?.length) setFormError(problemMessage(res.problem));
  }

  if (done) return <Alert tone="success">{t.done}</Alert>;
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && <Alert tone="danger">{formError}</Alert>}
      <TextField
        name="email"
        type="email"
        label={t.email}
        autoComplete="email"
        required
        error={errors.email}
      />
      <Button type="submit" disabled={pending || !hydrated}>
        {pending ? t.submitting : t.submit}
      </Button>
    </form>
  );
}
