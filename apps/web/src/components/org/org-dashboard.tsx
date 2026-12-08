'use client';

import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
  TextField,
} from '@otocheck/ui';
import { ASSIGNABLE_MEMBER_PERMISSIONS, PERMISSIONS, type PermissionCode } from '@otocheck/shared';
import { useRouter } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { api, type ApiResult, problemMessage } from '@/lib/api-client';
import { useHydrated } from '@/lib/use-hydrated';
import { tr } from '@/i18n/tr';

const t = tr.org;

interface Org {
  id: string;
  legalName: string;
  displayName: string;
  taxNumberMasked: string;
  taxOffice: string;
  city: string;
  district: string;
  addressLine: string;
  phone: string | null;
  email: string | null;
  verificationStatus: keyof typeof t.verification;
}
interface Member {
  id: string;
  userId: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  memberRole: 'ADMIN' | 'EMPLOYEE';
  permissions: PermissionCode[];
}
interface Invitation {
  id: string;
  email: string;
  memberRole: 'ADMIN' | 'EMPLOYEE';
  permissions: PermissionCode[];
  expiresAt: string;
}
interface Me {
  id: string;
  memberships: { organizationId: string; memberRole: string; permissions: PermissionCode[] }[];
}

interface State {
  org: Org;
  me: Me;
  perms: Set<PermissionCode>;
  members: Member[] | null;
  invitations: Invitation[] | null;
}

const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' });
const label = (p: PermissionCode) => PERMISSIONS[p].description;

async function fetchState(orgId: string): Promise<ApiResult<State>> {
  const [org, me] = await Promise.all([
    api<Org>('GET', `/organizations/${orgId}`),
    api<Me>('GET', '/me'),
  ]);
  if (!org.ok) return org;
  if (!me.ok) return me;
  const perms = new Set(
    me.data.memberships.find((m) => m.organizationId === orgId)?.permissions ?? [],
  );
  const [members, invitations] = await Promise.all([
    perms.has('org.members.read') ? api<Member[]>('GET', `/organizations/${orgId}/members`) : null,
    perms.has('org.members.manage')
      ? api<Invitation[]>('GET', `/organizations/${orgId}/invitations`)
      : null,
  ]);
  return {
    ok: true,
    status: 200,
    data: {
      org: org.data,
      me: me.data,
      perms,
      members: members?.ok ? members.data : null,
      invitations: invitations?.ok ? invitations.data : null,
    },
  };
}

export function OrgDashboard({ orgId }: { orgId: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string }>();

  const apply = useCallback(
    (res: ApiResult<State>) => {
      if (res.ok) return setState(res.data);
      if (res.status === 401) return router.replace(`/giris?returnTo=/galeri/${orgId}`);
      setError(problemMessage(res.problem));
    },
    [orgId, router],
  );
  const reload = () => fetchState(orgId).then(apply);

  useEffect(() => {
    let active = true;
    void fetchState(orgId).then((r) => active && apply(r));
    return () => {
      active = false;
    };
  }, [orgId, apply]);

  async function act(method: string, path: string, body: unknown, success: string) {
    const res = await api(method, path, body);
    setNotice(
      res.ok
        ? { tone: 'success', text: success }
        : { tone: 'danger', text: problemMessage(res.problem) },
    );
    await reload();
    return res.ok;
  }

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!state) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  const { org, me, perms, members, invitations } = state;
  const canManage = perms.has('org.members.manage');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-navy-900">{org.displayName}</h1>
        <Badge tone={org.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}>
          {t.verification[org.verificationStatus]}
        </Badge>
      </div>
      {org.verificationStatus !== 'VERIFIED' && <Alert>{t.verificationNote}</Alert>}
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>{t.profile}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {(
              [
                [t.legalName, org.legalName],
                [t.taxNumber, org.taxNumberMasked],
                [t.taxOffice, org.taxOffice],
                [t.addressLine, `${org.addressLine}, ${org.district} / ${org.city}`],
                [t.phone, org.phone ?? '—'],
                [t.email, org.email ?? '—'],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {members && (
        <Card>
          <CardHeader>
            <CardTitle>{t.team}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border rounded-md border border-border">
              {members.map((m) => (
                <MemberRow
                  key={m.id}
                  member={m}
                  isMe={m.userId === me.id}
                  canManage={canManage}
                  onSave={(p) =>
                    act(
                      'PATCH',
                      `/organizations/${orgId}/members/${m.id}`,
                      { permissions: p },
                      t.permissionsSaved,
                    )
                  }
                  onRemove={() =>
                    act('DELETE', `/organizations/${orgId}/members/${m.id}`, undefined, t.removed)
                  }
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {canManage && (
        <InviteCard
          invitations={invitations ?? []}
          onInvite={(body) => act('POST', `/organizations/${orgId}/invitations`, body, t.invited)}
          onRevoke={(id) =>
            act('DELETE', `/organizations/${orgId}/invitations/${id}`, undefined, t.revoked)
          }
        />
      )}
    </div>
  );
}

function PermissionChecks({
  name,
  selected,
  onChange,
  disabled,
}: {
  name: string;
  selected: Set<PermissionCode>;
  onChange: (next: Set<PermissionCode>) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {ASSIGNABLE_MEMBER_PERMISSIONS.map((p) => (
        <label key={p} className="flex items-center gap-1.5 text-xs">
          <input
            type="checkbox"
            name={name}
            className="accent-navy-900"
            checked={selected.has(p)}
            disabled={disabled}
            onChange={(e) => {
              const next = new Set(selected);
              if (e.target.checked) next.add(p);
              else next.delete(p);
              onChange(next);
            }}
          />
          {label(p)}
        </label>
      ))}
    </div>
  );
}

function MemberRow({
  member,
  isMe,
  canManage,
  onSave,
  onRemove,
}: {
  member: Member;
  isMe: boolean;
  canManage: boolean;
  onSave: (p: PermissionCode[]) => Promise<boolean>;
  onRemove: () => Promise<boolean>;
}) {
  const [selected, setSelected] = useState(new Set(member.permissions));
  const name = [member.firstName, member.lastName].filter(Boolean).join(' ') || member.email;
  const dirty =
    selected.size !== member.permissions.length || member.permissions.some((p) => !selected.has(p));
  return (
    <li className="flex flex-col gap-2 p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">
            {name} {isMe && <Badge tone="success">{t.you}</Badge>}
          </p>
          <p className="text-xs text-muted-foreground">
            {member.email} · {t.roles[member.memberRole]}
          </p>
        </div>
        {canManage && (
          <Button size="sm" variant="outline" onClick={() => void onRemove()}>
            {t.remove}
          </Button>
        )}
      </div>
      {member.memberRole === 'ADMIN' ? (
        <p className="text-xs text-muted-foreground">{t.allPermissions}</p>
      ) : canManage ? (
        <div className="flex flex-wrap items-center gap-3">
          <PermissionChecks name={`perm-${member.id}`} selected={selected} onChange={setSelected} />
          {dirty && (
            <Button size="sm" onClick={() => void onSave([...selected])}>
              {t.savePermissions}
            </Button>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {member.permissions.map(label).join(', ') || t.noPermissions}
        </p>
      )}
    </li>
  );
}

function InviteCard({
  invitations,
  onInvite,
  onRevoke,
}: {
  invitations: Invitation[];
  onInvite: (body: unknown) => Promise<boolean>;
  onRevoke: (id: string) => Promise<boolean>;
}) {
  const hydrated = useHydrated();
  const [role, setRole] = useState<'EMPLOYEE' | 'ADMIN'>('EMPLOYEE');
  const [selected, setSelected] = useState(new Set<PermissionCode>(['org.listings.manage']));
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const email = String(new FormData(form).get('email') ?? '');
    const ok = await onInvite({
      email,
      memberRole: role,
      permissions: role === 'ADMIN' ? [] : [...selected],
    });
    if (ok) form.reset();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.invite}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          <TextField name="email" type="email" label={t.inviteEmail} required />
          <fieldset className="flex gap-4 text-sm">
            <legend className="mb-1 text-sm font-medium">{t.inviteRole}</legend>
            {(['EMPLOYEE', 'ADMIN'] as const).map((r) => (
              <label key={r} className="flex items-center gap-1.5">
                <input
                  type="radio"
                  name="memberRole"
                  className="accent-navy-900"
                  checked={role === r}
                  onChange={() => setRole(r)}
                />
                {t.roles[r]}
              </label>
            ))}
          </fieldset>
          {role === 'EMPLOYEE' && (
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-sm font-medium">{t.invitePermissions}</legend>
              <PermissionChecks name="invite-perm" selected={selected} onChange={setSelected} />
            </fieldset>
          )}
          <div>
            <Button type="submit" disabled={!hydrated}>
              {t.sendInvite}
            </Button>
          </div>
        </form>
        {invitations.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">{t.pendingInvites}</h3>
            <ul className="divide-y divide-border rounded-md border border-border">
              {invitations.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                  <div>
                    <p className="font-medium">{i.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.roles[i.memberRole]} · {t.expires}: {dateFmt.format(new Date(i.expiresAt))}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => void onRevoke(i.id)}>
                    {t.revoke}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
