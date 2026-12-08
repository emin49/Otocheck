import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthCard } from '@/components/auth/auth-card';
import { LoginForm } from '@/components/auth/login-form';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.auth.login.title };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { returnTo } = await searchParams;
  return (
    <AuthCard
      title={tr.auth.login.title}
      footer={
        <>
          {tr.auth.login.noAccount}{' '}
          <Link
            href="/kayit"
            className="font-medium text-turquoise-700 underline underline-offset-2"
          >
            {tr.nav.register}
          </Link>
        </>
      }
    >
      <LoginForm returnTo={returnTo} />
    </AuthCard>
  );
}
