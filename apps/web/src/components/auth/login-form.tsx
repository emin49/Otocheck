'use client';

import { Alert, Button, TextField } from '@otocheck/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import {
  api,
  fieldErrors,
  notifyAuthChanged,
  problemMessage,
  safeReturnTo,
} from '@/lib/api-client';
import { useHydrated } from '@/lib/use-hydrated';
import { tr } from '@/i18n/tr';

const t = tr.auth.login;

export function LoginForm({ returnTo }: { returnTo?: string }) {
  const hydrated = useHydrated();
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPending(true);
    setFormError(undefined);
    const res = await api('POST', '/auth/login', {
      email: String(f.get('email') ?? ''),
      password: String(f.get('password') ?? ''),
    });
    setPending(false);
    if (res.ok) {
      notifyAuthChanged();
      router.push(safeReturnTo(returnTo)); // AC-011: returnTo'ya dön
      return;
    }
    setErrors(fieldErrors(res.problem));
    if (!res.problem.errors?.length) setFormError(problemMessage(res.problem));
  }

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
      <TextField
        name="password"
        type="password"
        label={t.password}
        autoComplete="current-password"
        required
        error={errors.password}
      />
      <div className="flex justify-end">
        <Link
          href="/parola-sifirla"
          className="text-sm text-turquoise-700 underline underline-offset-2"
        >
          {t.forgot}
        </Link>
      </div>
      <Button type="submit" disabled={pending || !hydrated}>
        {pending ? t.submitting : t.submit}
      </Button>
    </form>
  );
}
