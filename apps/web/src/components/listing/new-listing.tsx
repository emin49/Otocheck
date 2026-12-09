'use client';

import { Alert, Skeleton } from '@otocheck/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api-client';
import type { ManagedListing, MeWithMemberships } from '@/lib/listing-types';
import { tr } from '@/i18n/tr';
import { type PublisherOption, VehicleForm } from './vehicle-form';

const t = tr.listing;

/** Yeni ilan: araç adımı kaydedilince taslak oluşur ve sihirbaza geçilir (FR-020). */
export function NewListing() {
  const router = useRouter();
  const [me, setMe] = useState<MeWithMemberships | null>();

  useEffect(() => {
    let active = true;
    void api<MeWithMemberships>('GET', '/me').then((r) => {
      if (!active) return;
      if (r.status === 401) return router.push('/giris?returnTo=/ilan/yeni');
      setMe(r.ok ? r.data : null);
    });
    return () => {
      active = false;
    };
  }, [router]);

  if (me === undefined) return <Skeleton className="h-96 w-full" />;
  if (me === null) return <Alert tone="danger">{t.loadError}</Alert>;

  const publishers: PublisherOption[] = me.memberships
    .filter((m) => m.permissions.includes('org.listings.manage'))
    .map((m) => ({ value: m.organizationId, label: m.displayName }));
  const canIndividual = me.permissions.includes('listing.create');

  if (!canIndividual && publishers.length === 0) {
    return <Alert tone="warning">{t.noPermission}</Alert>;
  }

  return (
    <VehicleForm
      publishers={publishers}
      allowSelf={canIndividual}
      submitLabel={t.saveAndNext}
      onSubmit={async (body) => {
        const res = await api<ManagedListing>('POST', '/listings', body);
        if (res.ok) router.push(`/ilan/${res.data.id}/duzenle`);
        return res;
      }}
    />
  );
}
