'use client';

import { Alert, Badge, Button, Card, CardContent, Skeleton } from '@otocheck/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api-client';
import { type ModerationQueueItem, priceFmt } from '@/lib/listing-types';
import { tr } from '@/i18n/tr';

const t = tr.moderation;
const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });

/** Onay bekleyen ilanlar (FR-222). Yetki API'de denetlenir; bu sayfa yalnızca sonucu gösterir. */
export function ModerationQueue() {
  const router = useRouter();
  const [items, setItems] = useState<ModerationQueueItem[] | 'forbidden' | null>();

  useEffect(() => {
    let active = true;
    void api<ModerationQueueItem[]>('GET', '/admin/listings/moderation-queue').then((res) => {
      if (!active) return;
      if (res.status === 401) return router.push('/giris?returnTo=/yonetim/moderasyon');
      setItems(res.ok ? res.data : res.status === 403 ? 'forbidden' : null);
    });
    return () => {
      active = false;
    };
  }, [router]);

  if (items === undefined) return <Skeleton className="h-48 w-full" />;
  if (items === 'forbidden') return <Alert tone="danger">{t.forbidden}</Alert>;
  if (items === null) return <Alert tone="danger">{t.loadError}</Alert>;
  if (items.length === 0) return <p className="text-muted-foreground">{t.empty}</p>;

  return (
    <ul className="flex flex-col gap-3">
      {items.map((l) => {
        const title = l.title ?? tr.listing.untitled;
        return (
          <li key={l.id}>
            <Card>
              <CardContent className="flex flex-wrap items-center gap-4 pt-6">
                <div className="h-16 w-24 shrink-0 overflow-hidden rounded bg-muted">
                  {l.coverThumbUrl && (
                    // Görseller API üzerinden yetkiyle sunulur.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.coverThumbUrl} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-medium">{title}</span>
                  <span className="text-sm text-muted-foreground">
                    {[l.brandName, l.modelName, l.modelYear].filter(Boolean).join(' · ')}
                    {l.price !== null && ` · ${priceFmt.format(l.price)}`}
                    {l.city && ` · ${l.city}`}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {l.sellerType === 'DEALER'
                      ? `${t.sellerDealer}: ${l.organizationName ?? '—'}`
                      : t.sellerIndividual}
                    {l.submittedAt &&
                      ` · ${t.submittedAt}: ${dateFmt.format(new Date(l.submittedAt))}`}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {l.duplicateVin && <Badge tone="danger">{t.duplicateVin}</Badge>}
                    {l.republish && <Badge tone="warning">{t.republish}</Badge>}
                    {l.isDemo && <Badge tone="demo">{tr.listing.demoCatalog}</Badge>}
                  </div>
                </div>
                <Button asChild variant="outline">
                  <Link href={`/yonetim/moderasyon/${l.id}`} aria-label={`${t.review}: ${title}`}>
                    {t.review}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
