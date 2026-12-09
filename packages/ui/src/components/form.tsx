import { type ComponentProps, type ReactNode, useId } from 'react';
import { cn } from '../lib/cn';

const fieldBase =
  'h-10 w-full rounded-md border border-border bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-[invalid=true]:border-danger';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldBase, className)} {...props} />;
}

export function Label({ className, ...props }: ComponentProps<'label'>) {
  return <label className={cn('text-sm font-medium', className)} {...props} />;
}

/**
 * Etiket + giriş + yardım/hata metni. Hata `aria-describedby` ve
 * `aria-invalid` ile ekran okuyuculara bağlanır.
 */
export function TextField({
  label,
  error,
  hint,
  className,
  id,
  ...props
}: ComponentProps<'input'> & { label: string; error?: string; hint?: string }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = [hint && `${inputId}-hint`, error && `${inputId}-error`]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={inputId}>{label}</Label>
      <Input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        {...props}
      />
      {hint && (
        <p id={`${inputId}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function CheckboxField({
  label,
  error,
  className,
  id,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { label: ReactNode; error?: string }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-start gap-2">
        <input
          id={inputId}
          type="checkbox"
          className="mt-0.5 size-4 shrink-0 accent-navy-900"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...props}
        />
        <label htmlFor={inputId} className="text-sm leading-snug">
          {label}
        </label>
      </div>
      {error && (
        <p id={`${inputId}-error`} className="pl-6 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function FieldShell({
  inputId,
  label,
  hint,
  error,
  className,
  children,
}: {
  inputId: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={inputId}>{label}</Label>
      {children}
      {hint && (
        <p id={`${inputId}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const describedBy = (id: string, hint?: string, error?: string) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

/** Etiketli yerel `<select>`; seçenekler `options` ile verilir, boş seçenek isteğe bağlı. */
export function SelectField({
  label,
  error,
  hint,
  className,
  id,
  options,
  placeholder,
  ...props
}: ComponentProps<'select'> & {
  label: string;
  error?: string;
  hint?: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  placeholder?: string;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell inputId={inputId} label={label} hint={hint} error={error} className={className}>
      <select
        id={inputId}
        className={fieldBase}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, hint, error)}
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function TextareaField({
  label,
  error,
  hint,
  className,
  id,
  ...props
}: ComponentProps<'textarea'> & { label: string; error?: string; hint?: string }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell inputId={inputId} label={label} hint={hint} error={error} className={className}>
      <textarea
        id={inputId}
        className={cn(fieldBase, 'h-auto min-h-28 py-2')}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, hint, error)}
        {...props}
      />
    </FieldShell>
  );
}
