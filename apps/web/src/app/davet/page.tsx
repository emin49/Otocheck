import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/auth-card';
import { AcceptInvitation } from '@/components/org/accept-invitation';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.org.acceptTitle, referrer: 'no-referrer' };

export default async function InvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthCard title={tr.org.acceptTitle}>
      <AcceptInvitation token={token} />
    </AuthCard>
  );
}
