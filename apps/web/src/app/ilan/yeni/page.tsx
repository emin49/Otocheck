import type { Metadata } from 'next';
import { NewListing } from '@/components/listing/new-listing';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.listing.newTitle };

export default function NewListingPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{tr.listing.newTitle}</h1>
        <p className="text-muted-foreground">{tr.listing.newDescription}</p>
      </header>
      <NewListing />
    </div>
  );
}
