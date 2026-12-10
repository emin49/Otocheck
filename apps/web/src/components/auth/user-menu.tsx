'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, AUTH_CHANGED_EVENT, notifyAuthChanged } from '@/lib/api-client';
import { tr } from '@/i18n/tr';

interface MeSummary {
  profile: { firstName: string } | null;
  email: string;
  permissions: string[];
}

/** Üst menüdeki oturum alanı: oturum yoksa Giriş/Kayıt, varsa Hesabım/Çıkış. */
export function UserMenu() {
  const router = useRouter();
  const [me, setMe] = useState<MeSummary | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const load = () =>
      api<MeSummary>('GET', '/me').then((res) => {
        if (active) setMe(res.ok ? res.data : null);
      });
    void load();
    window.addEventListener(AUTH_CHANGED_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(AUTH_CHANGED_EVENT, load);
    };
  }, []);

  async function logout() {
    await api('POST', '/auth/logout');
    notifyAuthChanged();
    router.push('/');
    router.refresh();
  }

  const link = 'hover:text-turquoise-100';
  if (me === undefined) return <li aria-hidden className="w-24" />;
  if (me === null) {
    return (
      <>
        <li>
          <Link href="/giris" className={link}>
            {tr.nav.login}
          </Link>
        </li>
        <li>
          <Link
            href="/kayit"
            className="rounded-md bg-turquoise-500 px-3 py-1.5 font-medium text-navy-900 hover:bg-turquoise-100"
          >
            {tr.nav.register}
          </Link>
        </li>
      </>
    );
  }
  return (
    <>
      <li>
        <Link href="/ilanlarim" className={link}>
          {tr.nav.myListings}
        </Link>
      </li>
      {me.permissions.includes('listing.moderate') && (
        <li>
          <Link href="/yonetim/moderasyon" className={link}>
            {tr.nav.moderation}
          </Link>
        </li>
      )}
      <li>
        <Link href="/hesap" className={link}>
          {tr.nav.account}
          {me.profile ? ` (${me.profile.firstName})` : ''}
        </Link>
      </li>
      <li>
        <button type="button" onClick={logout} className={`${link} cursor-pointer`}>
          {tr.nav.logout}
        </button>
      </li>
    </>
  );
}
