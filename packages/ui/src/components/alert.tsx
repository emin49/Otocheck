import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

const alertVariants = cva('rounded-md border p-4 text-sm', {
  variants: {
    tone: {
      info: 'border-navy-100 bg-navy-50 text-navy-800',
      warning: 'border-warning/30 bg-warning-soft text-warning',
      success: 'border-success/30 bg-success-soft text-success',
      danger: 'border-danger/30 bg-danger-soft text-danger',
    },
  },
  defaultVariants: { tone: 'info' },
});

export function Alert({
  className,
  tone,
  role,
  ...props
}: ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return (
    <div
      role={role ?? (tone === 'danger' ? 'alert' : 'status')}
      className={cn(alertVariants({ tone }), className)}
      {...props}
    />
  );
}
