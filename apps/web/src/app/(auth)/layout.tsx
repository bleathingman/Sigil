import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <header className="px-6 py-5">
        <Link href="/" aria-label="Sigil home">
          <Logo />
        </Link>
      </header>
      <main className="flex items-start justify-center px-5 pt-[8vh] pb-16">
        <div className="w-full max-w-sm animate-pop-in">{children}</div>
      </main>
      <footer className="px-6 py-5 text-center text-xs text-fg-subtle">
        Passwords are hashed with argon2id. Sign-in attempts are rate limited.
      </footer>
    </div>
  );
}
