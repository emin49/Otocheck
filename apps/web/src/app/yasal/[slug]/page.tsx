import 'server-only';
import { Alert, Badge } from '@otocheck/ui';
import { LEGAL_SLUGS, type PublicLegalType } from '@otocheck/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { tr } from '@/i18n/tr';

interface LegalDoc {
  title: string;
  body: string;
  version: string;
  draft: boolean;
}

const BY_SLUG = Object.fromEntries(
  Object.entries(LEGAL_SLUGS).map(([type, slug]) => [slug, type as PublicLegalType]),
);

async function load(slug: string): Promise<LegalDoc | null> {
  const type = BY_SLUG[slug];
  if (!type) return null;
  const base = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';
  try {
    const res = await fetch(`${base}/api/v1/legal/documents/${type}/current`, {
      cache: 'no-store',
    });
    return res.ok ? ((await res.json()) as LegalDoc) : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const doc = await load((await params).slug);
  return { title: doc?.title ?? tr.auth.legal.notFound };
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!BY_SLUG[slug]) notFound();
  const doc = await load(slug);
  if (!doc) return <Alert tone="danger">{tr.auth.legal.notFound}</Alert>;
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-navy-900">{doc.title}</h1>
        {doc.draft && <Badge tone="warning">{tr.auth.legal.draftBadge}</Badge>}
      </div>
      <p className="text-sm text-muted-foreground">
        {tr.auth.legal.version}: {doc.version}
      </p>
      {doc.body.split('\n\n').map((p) => (
        <p key={p} className="leading-relaxed">
          {p}
        </p>
      ))}
    </article>
  );
}
