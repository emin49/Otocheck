'use client';

import { Button } from '@otocheck/ui';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

/** Sunucu bileşenini yeniden çalıştırarak verileri tazeler. */
export function RefreshButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      onClick={() => startTransition(() => router.refresh())}
      disabled={pending}
      aria-live="polite"
    >
      {pending ? pendingLabel : label}
    </Button>
  );
}
