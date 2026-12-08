'use client';

import { Alert, Button } from '@otocheck/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, notifyAuthChanged, problemMessage } from '@/lib/api-client';
import { tr } from '@/i18n/tr';

const t = tr.org;

/** Davet kabulü bilinçli bir tıklama ister (bağlantıyı açmak tek başına üye yapmaz). */
export function AcceptInvitation({ token }: { token?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  if (!token) return <Alert tone="danger">{t.missingToken}</Alert>;

  async function accept() {
    setPending(true);
    setError(undefined);
    const res = await api<{ organizationId: string }>('POST', '/organization-invitations/accept', {
      token,
    });
    setPending(false);
    if (res.ok) {
      notifyAuthChanged();
      router.push(`/galeri/${res.data.organizationId}`);
      return;
    }
    if (res.status === 401) {
      router.push(`/giris?returnTo=${encodeURIComponent(`/davet?token=${token}`)}`);
      return;
    }
    setError(problemMessage(res.problem));
  }

  return (
    <>
      <p className="text-sm">{t.acceptBody}</p>
      {error && <Alert tone="danger">{error}</Alert>}
      <Button onClick={accept} disabled={pending}>
        {pending ? t.accepting : t.accept}
      </Button>
    </>
  );
}
