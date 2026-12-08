import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@otocheck/ui';
import type { Metadata } from 'next';
import { RefreshButton } from '@/components/refresh-button';
import { tr } from '@/i18n/tr';
import { getSystemStatus, type CheckName } from '@/lib/system-status';

export const metadata: Metadata = { title: tr.status.title };
export const dynamic = 'force-dynamic';

const CHECK_ORDER: CheckName[] = ['database', 'redis', 'storage'];

export default async function StatusPage() {
  const t = tr.status;
  const status = await getSystemStatus();
  const time = new Intl.DateTimeFormat('tr-TR', {
    timeStyle: 'medium',
    timeZone: 'Europe/Istanbul',
  }).format(status.checkedAt);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-navy-900">{t.title}</h1>
          <p className="text-muted-foreground">{t.description}</p>
        </div>
        <RefreshButton label={t.refresh} pendingLabel={t.refreshing} />
      </div>

      {status.kind === 'unreachable' ? (
        <Alert tone="danger" data-testid="status-summary">
          <p className="font-medium">{t.unreachable}</p>
          <p>{t.unreachableHelp}</p>
        </Alert>
      ) : (
        <>
          <Alert tone={status.kind === 'ok' ? 'info' : 'warning'} data-testid="status-summary">
            <p className="font-medium">{status.kind === 'ok' ? t.allUp : t.degraded}</p>
          </Alert>
          <ul className="grid gap-4 md:grid-cols-3">
            {CHECK_ORDER.map((name) => {
              const c = status.ready.checks[name];
              return (
                <li key={name}>
                  <Card data-testid={`check-${name}`}>
                    <CardHeader>
                      <CardTitle className="text-base">{t.checks[name]}</CardTitle>
                      <CardDescription>
                        {t.latency}: {c.latencyMs} ms
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Badge tone={c.status === 'up' ? 'success' : 'danger'}>
                        {c.status === 'up' ? t.up : t.down}
                      </Badge>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
          {status.info && (
            <dl className="grid max-w-md grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">{t.environment}</dt>
              <dd>{status.info.environment}</dd>
              <dt className="text-muted-foreground">{t.version}</dt>
              <dd>{status.info.version}</dd>
              <dt className="text-muted-foreground">{t.publicListings}</dt>
              <dd>{status.info.features.publicListings ? t.enabled : t.disabled}</dd>
            </dl>
          )}
        </>
      )}
      <p className="text-xs text-muted-foreground">
        {t.checkedAt}: <time dateTime={status.checkedAt.toISOString()}>{time}</time>
      </p>
    </div>
  );
}
