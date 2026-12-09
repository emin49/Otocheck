'use client';

import { Alert, Badge, Button, Card, CardContent, Skeleton } from '@otocheck/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api-client';
import { kmFmt, type ListingSummary, type MeWithMemberships, priceFmt } from '@/lib/listing-types';
import { tr } from '@/i18n/tr';
import { statusTone } from './listing-wizard';

const t = tr.listing;

interface Section {
  key: string;
  title: string | null;
  items: ListingSummary[];
}

/** Bireysel ilanlar + üyesi olunan galerilerin envanteri (FR-143 özet). */
export function MyListings() {
  const router = useRouter();
  const [sections, setSections] = useState<Section[] | null>();

  useEffect(() => {
    let active = true;
    void (async () => {
      const [mine, me] = await Promise.all([
        api<ListingSummary[]>('GET', '/me/listings'),
        api<MeWithMemberships>('GET', '/me'),
      ]);
      if (!active) return;
      if (mine.status === 401) return router.push('/giris?returnTo=/ilanlarim');
      if (!mine.ok || !me.ok) return setSections(null);
      const orgs = await Promise.all(
        me.data.memberships.map(async (m) => {
          const r = await api<ListingSummary[]>(
            'GET',
            `/organizations/${m.organizationId}/listings`,
          );
          return {
            key: m.organizationId,
            title: t.orgListingsTitle(m.displayName),
            items: r.ok ? r.data : [],
          };
        }),
      );
      if (active) setSections([{ key: 'me', title: null, items: mine.data }, ...orgs]);
    })();
    return () => {
      active = false;
    };
  }, [router]);

  if (sections === undefined) return <Skeleton className="h-48 w-full" />;
  if (sections === null) return <Alert tone="danger">{t.loadError}</Alert>;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Button asChild>
          <Link href="/ilan/yeni">{t.newListing}</Link>
        </Button>
      </div>
      {sections.map((s) => (
        <section key={s.key} aria-label={s.title ?? t.myTitle} className="flex flex-col gap-3">
          {s.title && <h2 className="text-lg font-semibold">{s.title}</h2>}
          {s.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.empty}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {s.items.map((l) => (
                <li key={l.id}>
                  <Card>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
                      <div className="flex flex-col gap-1">
                        <span className="font-medium">{l.title ?? t.untitled}</span>
                        <span className="text-sm text-muted-foreground">
                          {[l.brandName, l.modelName, l.modelYear].filter(Boolean).join(' · ')}
                          {' · '}
                          {kmFmt.format(l.mileageKm)} km
                          {l.price !== null && ` · ${priceFmt.format(l.price)}`}
                        </span>
                        <span className="flex flex-wrap gap-2">
                          <Badge tone={statusTone(l.status)}>{t.statuses[l.status]}</Badge>
                          {l.status === 'DRAFT' && l.missingFieldCount > 0 && (
                            <Badge tone="warning">{t.missingCount(l.missingFieldCount)}</Badge>
                          )}
                        </span>
                      </div>
                      <Button asChild variant="outline" size="sm">
                        <Link
                          href={`/ilan/${l.id}/duzenle`}
                          aria-label={`${t.edit}: ${l.title ?? t.untitled}`}
                        >
                          {t.edit}
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
