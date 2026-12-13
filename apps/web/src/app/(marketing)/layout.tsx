import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { getSession } from '@/server/session';

export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5">
          <Link href="/" aria-label="Sigil home">
            <Logo />
          </Link>
          <nav
            className="hidden items-center gap-6 text-[13px] text-fg-muted md:flex"
            aria-label="Main"
          >
            <a href="#product" className="transition-colors hover:text-fg">
              Product
            </a>
            <a href="#security" className="transition-colors hover:text-fg">
              Security
            </a>
            <a href="#pricing" className="transition-colors hover:text-fg">
              Pricing
            </a>
          </nav>
          <div className="flex items-center gap-2">
            {session ? (
              <Button asChild size="md">
                <Link href="/dashboard">Open dashboard</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="md">
                  <Link href="/sign-in">Sign in</Link>
                </Button>
                <Button asChild size="md">
                  <Link href="/sign-up">Get started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-xs text-fg-subtle">
          <Logo className="text-fg-muted" />
          <p>Independent software. Not affiliated with Roblox Corporation.</p>
        </div>
      </footer>
    </div>
  );
}
