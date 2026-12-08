import { Card, CardContent, CardDescription, CardHeader } from '@otocheck/ui';
import type { ReactNode } from 'react';

/** Kimlik sayfaları için ortalanmış kart düzeni. */
export function AuthCard({
  title,
  description,
  children,
  footer,
  wide,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={`mx-auto flex w-full flex-col gap-4 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
      <Card>
        <CardHeader>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">{children}</CardContent>
      </Card>
      {footer && <p className="text-center text-sm text-muted-foreground">{footer}</p>}
    </div>
  );
}
