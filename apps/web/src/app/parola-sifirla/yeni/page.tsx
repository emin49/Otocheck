import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/auth-card';
import { ResetForm } from '@/components/auth/reset-form';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.auth.reset.title, referrer: 'no-referrer' };

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthCard title={tr.auth.reset.title}>
      <ResetForm token={token} />
    </AuthCard>
  );
}
