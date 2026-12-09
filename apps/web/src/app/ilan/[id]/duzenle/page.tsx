import type { Metadata } from 'next';
import { ListingWizard } from '@/components/listing/listing-wizard';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = { title: tr.listing.editTitle };

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <h1 className="text-2xl font-bold">{tr.listing.editTitle}</h1>
      <ListingWizard id={id} />
    </div>
  );
}
