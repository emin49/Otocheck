'use client';

import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
  TextField,
} from '@otocheck/ui';
import { ROLES, type RoleCode } from '@otocheck/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { api, type ApiResult, fieldErrors, problemMessage } from '@/lib/api-client';
import { useHydrated } from '@/lib/use-hydrated';
import { tr } from '@/i18n/tr';

const t = tr.auth.account;

interface Me {
  email: string;
  accountType: 'INDIVIDUAL' | 'CORPORATE';
  status: keyof typeof t.statuses;
  emailVerified: boolean;
  profile: { firstName: string; lastName: string } | null;
  roles: RoleCode[];
  memberships: { organizationId: string; displayName: string; memberRole: 'ADMIN' | 'EMPLOYEE' }[];
}

interface Session {
  id: string;
  current: boolean;
  userAgent: string | null;
  lastUsedAt: string;
}

function fetchAccount() {
  return Promise.all([api<Me>('GET', '/me'), api<Session[]>('GET', '/me/sessions')]);
}

const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });

/** Kullanıcı aracısından kısa cihaz özeti (ham değer gösterilmez). */
function deviceLabel(ua: string | null): string {
  if (!ua) return t.unknownDevice;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : null;
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad/.test(ua)
        ? 'iOS'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : null;
  return [browser, os].filter(Boolean).join(' · ') || t.unknownDevice;
}

export function AccountView() {
  const router = useRouter();
  const [me, setMe] = useState<Me>();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string }>();

  const apply = useCallback(
    ([m, s]: [ApiResult<Me>, ApiResult<Session[]>]) => {
      if (!m.ok) {
        if (m.status === 401) router.replace('/giris?returnTo=/hesap');
        else setNotice({ tone: 'danger', text: problemMessage(m.problem) });
        return;
      }
      setMe(m.data);
      if (s.ok) setSessions(s.data);
    },
    [router],
  );
  const load = () => fetchAccount().then(apply);

  useEffect(() => {
    let active = true;
    void fetchAccount().then((r) => active && apply(r));
    return () => {
      active = false;
    };
  }, [apply]);

  async function act(method: string, path: string, success?: string) {
    const res = await api(method, path);
    setNotice(
      res.ok
        ? success
          ? { tone: 'success', text: success }
          : undefined
        : { tone: 'danger', text: problemMessage(res.problem) },
    );
    await load();
  }

  if (!me) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <span className="sr-only">{t.loading}</span>
        <Skeleton className="h-32" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold tracking-tight text-navy-900">{t.title}</h1>
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      {!me.emailVerified && (
        <Alert tone="warning">
          <p className="font-semibold">{t.unverifiedTitle}</p>
          <p className="mb-2">{t.unverifiedBody}</p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => act('POST', '/auth/email/resend', t.resent)}
          >
            {t.resend}
          </Button>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t.profile}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">
                {tr.auth.register.firstName} {tr.auth.register.lastName}
              </dt>
              <dd className="font-medium">
                {me.profile ? `${me.profile.firstName} ${me.profile.lastName}` : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t.email}</dt>
              <dd className="font-medium">{me.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t.accountType}</dt>
              <dd className="font-medium">{t.types[me.accountType]}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t.status}</dt>
              <dd>
                <Badge tone={me.status === 'ACTIVE' ? 'success' : 'warning'}>
                  {t.statuses[me.status]}
                </Badge>
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">{t.roles}</dt>
              <dd className="font-medium">{me.roles.map((r) => ROLES[r]).join(', ') || '—'}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {(me.memberships.length > 0 || me.accountType === 'CORPORATE') && (
        <Card>
          <CardHeader>
            <CardTitle>{tr.org.myOrgs}</CardTitle>
            {me.memberships.length === 0 && (
              <CardDescription>{tr.org.createCtaBody}</CardDescription>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {me.memberships.map((m) => (
              <Link
                key={m.organizationId}
                href={`/galeri/${m.organizationId}`}
                className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-muted"
              >
                <span className="font-medium">{m.displayName}</span>
                <Badge>{tr.org.roles[m.memberRole]}</Badge>
              </Link>
            ))}
            {me.memberships.length === 0 && (
              <div>
                {/* AC-005: kurumsal hesap galeri sihirbazına yönlendirilir */}
                <Button asChild>
                  <Link href="/galeri/olustur">{tr.org.createCta}</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t.sessions}</CardTitle>
          <CardDescription>{t.sessionsHint}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <ul className="divide-y divide-border rounded-md border border-border">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <div>
                  <p className="font-medium">
                    {deviceLabel(s.userAgent)}{' '}
                    {s.current && <Badge tone="success">{t.current}</Badge>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t.lastUsed}: {dateFmt.format(new Date(s.lastUsedAt))}
                  </p>
                </div>
                {!s.current && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => act('DELETE', `/me/sessions/${s.id}`)}
                  >
                    {t.revoke}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {sessions.length > 1 && (
            <div>
              <Button size="sm" variant="outline" onClick={() => act('DELETE', '/me/sessions')}>
                {t.revokeOthers}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <ChangePasswordCard onChanged={() => void load()} />
    </div>
  );
}

function ChangePasswordCard({ onChanged }: { onChanged: () => void }) {
  const hydrated = useHydrated();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setPending(true);
    const res = await api('POST', '/me/password/change', {
      currentPassword: String(f.get('currentPassword') ?? ''),
      newPassword: String(f.get('newPassword') ?? ''),
    });
    setPending(false);
    if (res.ok) {
      form.reset();
      setErrors({});
      setMessage({ tone: 'success', text: t.passwordChanged });
      onChanged();
      return;
    }
    setErrors(fieldErrors(res.problem));
    setMessage(
      res.problem.errors?.length
        ? undefined
        : { tone: 'danger', text: problemMessage(res.problem) },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.changePassword}</CardTitle>
      </CardHeader>
      <CardContent>
        <form method="post" onSubmit={onSubmit} noValidate className="flex max-w-sm flex-col gap-4">
          {message && <Alert tone={message.tone}>{message.text}</Alert>}
          <TextField
            name="currentPassword"
            type="password"
            label={t.currentPassword}
            autoComplete="current-password"
            required
            error={errors.currentPassword}
          />
          <TextField
            name="newPassword"
            type="password"
            label={t.newPassword}
            autoComplete="new-password"
            hint={tr.auth.register.passwordHint}
            required
            error={errors.newPassword}
          />
          <div>
            <Button type="submit" disabled={pending || !hydrated}>
              {t.save}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
