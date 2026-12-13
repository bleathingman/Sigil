import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { Alert } from '@/components/ui/alert';
import { CreateWorkspaceForm } from '@/components/workspace/create-workspace-form';
import { requireUser } from '@/server/session';

export const metadata: Metadata = { title: 'Create a workspace' };

export default async function OnboardingPage() {
  const ctx = await requireUser('/onboarding');
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr]">
      <header className="flex items-center justify-between px-6 py-5">
        <Link href="/" aria-label="Sigil home">
          <Logo />
        </Link>
        <Link href="/account" className="text-[13px] text-fg-muted hover:text-fg">
          {ctx.actor.email}
        </Link>
      </header>
      <main className="flex items-start justify-center px-5 pt-[8vh] pb-16">
        <div className="grid w-full max-w-sm gap-5 animate-pop-in">
          <div className="grid gap-1.5">
            <p className="text-xs font-medium tracking-widest text-accent uppercase">Step 1 of 1</p>
            <h1 className="text-xl font-semibold tracking-tight">Create your workspace</h1>
            <p className="text-[13px] text-fg-muted">
              A workspace holds your services, scripts, keys and team. You start on the Free plan.
            </p>
          </div>
          {ctx.actor.emailVerified ? (
            <CreateWorkspaceForm />
          ) : (
            <Alert tone="warning" title="Confirm your email first">
              Open the confirmation link we sent to {ctx.actor.email}, then come back here.
            </Alert>
          )}
        </div>
      </main>
    </div>
  );
}
