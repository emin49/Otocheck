import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthCard } from '@/components/auth/auth-card';
import { ForgotForm } from '@/components/auth/forgot-form';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.auth.forgot.title };

export default function ForgotPage() {
  const t = tr.auth.forgot;
  return (
    <AuthCard
      title={t.title}
      description={t.description}
      footer={
        <Link href="/giris" className="font-medium text-turquoise-700 underline underline-offset-2">
          {t.back}
        </Link>
      }
    >
      <ForgotForm />
    </AuthCard>
  );
}
