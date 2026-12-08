import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@otocheck/ui';
import Link from 'next/link';
import { tr } from '@/i18n/tr';

export default function HomePage() {
  const t = tr.home;
  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-4">
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-navy-900">{t.title}</h1>
        <p className="max-w-2xl text-lg text-muted-foreground">{t.intro}</p>
        <div>
          <Button asChild variant="outline">
            <Link href="/durum">{t.statusLink}</Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="moduller" className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <h2 id="moduller" className="text-2xl font-semibold">
            {t.pillarsTitle}
          </h2>
          <Badge tone="warning">Planlandı</Badge>
        </div>
        <p className="text-sm text-muted-foreground">{t.plannedNote}</p>
        <ul className="grid gap-4 md:grid-cols-3">
          {t.pillars.map((p) => (
            <li key={p.title}>
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="text-base">{p.title}</CardTitle>
                  <CardDescription>{p.body}</CardDescription>
                </CardHeader>
                <CardContent />
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
