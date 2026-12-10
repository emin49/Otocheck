import type { Metadata } from 'next';
import { ModerationDetail } from '@/components/admin/moderation-detail';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.moderation.title, robots: { index: false } };

export default async function ModerationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <h1 className="text-2xl font-bold">{tr.moderation.title}</h1>
      <ModerationDetail id={id} />
    </div>
  );
}
