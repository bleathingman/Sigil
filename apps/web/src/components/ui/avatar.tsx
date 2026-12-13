import { cn } from '@/lib/utils';

/** Initials avatar. Deterministic, no external image requests. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials =
    name
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-border-strong bg-surface-3 text-[11px] font-semibold text-fg-muted',
        className,
      )}
    >
      {initials}
    </span>
  );
}
