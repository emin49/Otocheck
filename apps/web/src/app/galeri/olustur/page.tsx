import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/auth-card';
import { CreateOrgForm } from '@/components/org/create-org-form';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.org.createTitle };

export default function CreateOrgPage() {
  return (
    <div className="mx-auto w-full max-w-2xl">
      <AuthCard title={tr.org.createTitle} description={tr.org.createDescription} wide>
        <CreateOrgForm />
      </AuthCard>
    </div>
  );
}
