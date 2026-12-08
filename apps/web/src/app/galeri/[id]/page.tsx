import type { Metadata } from 'next';
import { OrgDashboard } from '@/components/org/org-dashboard';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.org.myOrgs };

export default async function OrgPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto w-full max-w-3xl">
      <OrgDashboard orgId={id} />
    </div>
  );
}
