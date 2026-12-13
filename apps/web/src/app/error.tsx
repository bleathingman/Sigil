'use client';
import { Button } from '@/components/ui/button';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="grid min-h-[60dvh] place-items-center px-5">
      <div className="grid max-w-sm justify-items-center gap-3 text-center">
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="text-[13px] text-fg-muted">
          The error was logged. Try again, and if it keeps happening, contact support
          {error.digest ? (
            <>
              {' '}
              with reference <code className="font-mono text-fg">{error.digest}</code>
            </>
          ) : null}
          .
        </p>
        <Button variant="secondary" onClick={reset}>
          Try again
        </Button>
      </div>
    </div>
  );
}
