'use client';

import { Alert, Button } from '@otocheck/ui';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api, notifyAuthChanged } from '@/lib/api-client';
import { tr } from '@/i18n/tr';

const t = tr.auth.verify;
type State = 'pending' | 'success' | 'expired' | 'invalid';

export function VerifyEmail({ token }: { token?: string }) {
  const [state, setState] = useState<State>(token ? 'pending' : 'invalid');
  const sent = useRef(false);

  useEffect(() => {
    // StrictMode'da efekt iki kez çalışır; token tek kullanımlık olduğu için bir kez gönder.
    if (!token || sent.current) return;
    sent.current = true;
    void api('POST', '/auth/email/verify', { token }).then((res) => {
      if (res.ok) {
        setState('success');
        notifyAuthChanged();
      } else setState(res.problem.code === 'TOKEN_EXPIRED' ? 'expired' : 'invalid');
    });
  }, [token]);

  if (!token) return <Alert tone="danger">{t.missingToken}</Alert>;
  if (state === 'pending') return <p className="text-sm text-muted-foreground">{t.pending}</p>;
  if (state === 'success') {
    return (
      <>
        <Alert tone="success">{t.success}</Alert>
        <Button asChild>
          <Link href="/hesap">{t.goAccount}</Link>
        </Button>
      </>
    );
  }
  return (
    <>
      <Alert tone="danger">{state === 'expired' ? t.expired : t.invalid}</Alert>
      {/* AC-007: yeni bağlantı isteme yolu */}
      <p className="text-sm text-muted-foreground">{t.resendHint}</p>
      <Button asChild variant="outline">
        <Link href="/giris?returnTo=/hesap">{t.goLogin}</Link>
      </Button>
    </>
  );
}
