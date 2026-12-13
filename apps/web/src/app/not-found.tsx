import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-5">
      <div className="grid max-w-sm justify-items-center gap-4 text-center">
        <Logo />
        <p className="font-mono text-xs text-fg-subtle">404</p>
        <h1 className="text-lg font-semibold">Nothing here</h1>
        <p className="text-[13px] text-fg-muted">
          The page does not exist, or you do not have access to it.
        </p>
        <Button asChild variant="secondary">
          <Link href="/dashboard">Go to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
