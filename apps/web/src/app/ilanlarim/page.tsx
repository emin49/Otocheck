import type { Metadata } from 'next';
import { MyListings } from '@/components/listing/my-listings';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.listing.myTitle };

export default function MyListingsPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{tr.listing.myTitle}</h1>
        <p className="text-muted-foreground">{tr.listing.myDescription}</p>
      </header>
      <MyListings />
    </div>
  );
}
