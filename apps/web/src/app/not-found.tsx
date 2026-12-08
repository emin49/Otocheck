import { Button } from '@otocheck/ui';
import Link from 'next/link';
import { tr } from '@/i18n/tr';

export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-2xl font-semibold">{tr.errors.notFoundTitle}</h1>
      <p className="text-muted-foreground">{tr.errors.notFoundBody}</p>
      <Button asChild variant="outline">
        <Link href="/">{tr.errors.backHome}</Link>
      </Button>
    </div>
  );
}
