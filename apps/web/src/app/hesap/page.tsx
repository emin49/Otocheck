import type { Metadata } from 'next';
import { AccountView } from '@/components/auth/account-view';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.auth.account.title };

export default function AccountPage() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <AccountView />
    </div>
  );
}
