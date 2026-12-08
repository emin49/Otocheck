import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthCard } from '@/components/auth/auth-card';
import { RegisterForm } from '@/components/auth/register-form';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.auth.register.title };

export default function RegisterPage() {
  const t = tr.auth.register;
  // Mailpit bağlantısı yalnızca yerel geliştirmede gösterilir.
  const mailpitUrl = process.env.APP_ENV === 'local' ? 'http://localhost:8025' : undefined;
  return (
    <AuthCard
      title={t.title}
      description={t.description}
      footer={
        <>
          {t.haveAccount}{' '}
          <Link
            href="/giris"
            className="font-medium text-turquoise-700 underline underline-offset-2"
          >
            {tr.nav.login}
          </Link>
        </>
      }
    >
      <RegisterForm mailpitUrl={mailpitUrl} />
    </AuthCard>
  );
}
