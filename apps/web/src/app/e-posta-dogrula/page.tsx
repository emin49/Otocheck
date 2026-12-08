import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/auth-card';
import { VerifyEmail } from '@/components/auth/verify-email';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.auth.verify.title, referrer: 'no-referrer' };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthCard title={tr.auth.verify.title}>
      <VerifyEmail token={token} />
    </AuthCard>
  );
}
