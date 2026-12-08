'use client';

import { Button } from '@otocheck/ui';
import { tr } from '@/i18n/tr';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <h1 className="text-2xl font-semibold">{tr.errors.genericTitle}</h1>
      <p className="text-muted-foreground">{tr.errors.genericBody}</p>
      <Button onClick={reset}>{tr.errors.retry}</Button>
    </div>
  );
}
