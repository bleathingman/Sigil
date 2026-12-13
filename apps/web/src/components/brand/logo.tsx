import { cn } from '@/lib/utils';

/** The Sigil mark: a seal (rotated square) with a keyhole. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-5', className)} aria-hidden="true" fill="none">
      <rect
        x="4.2"
        y="4.2"
        width="15.6"
        height="15.6"
        rx="2"
        transform="rotate(45 12 12)"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle cx="12" cy="10.4" r="2.1" fill="var(--accent)" />
      <path d="M11.15 12.1h1.7l.55 3.6h-2.8l.55-3.6Z" fill="var(--accent)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-semibold tracking-tight text-fg',
        className,
      )}
    >
      <LogoMark />
      <span className="text-[15px]">Sigil</span>
    </span>
  );
}
