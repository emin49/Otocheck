import type { Metadata } from 'next';
import { ModerationQueue } from '@/components/admin/moderation-queue';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.moderation.title, robots: { index: false } };

export default function ModerationPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{tr.moderation.title}</h1>
        <p className="text-muted-foreground">{tr.moderation.description}</p>
      </header>
      <ModerationQueue />
    </div>
  );
}
