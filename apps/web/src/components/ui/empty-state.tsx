import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border-strong px-6 py-12 text-center',
        className,
      )}
    >
      <div className="flex size-10 items-center justify-center rounded-md border border-border bg-surface-2 text-fg-muted">
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <div className="grid max-w-sm gap-1">
        <p className="text-sm font-medium text-fg">{title}</p>
        {description ? <p className="text-[13px] text-fg-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
