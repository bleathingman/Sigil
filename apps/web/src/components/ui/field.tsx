import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Label } from './label';

interface FieldProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string[] | string | undefined;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Label + control + hint/error. Pass `aria-describedby={`${id}-desc`}` to the control. */
export function Field({ id, label, hint, error, action, className, children }: FieldProps) {
  const message = Array.isArray(error) ? error[0] : error;
  return (
    <div className={cn('grid gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {action}
      </div>
      {children}
      {message ? (
        <p id={`${id}-desc`} className="text-xs text-danger" role="alert">
          {message}
        </p>
      ) : hint ? (
        <p id={`${id}-desc`} className="text-xs text-fg-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
