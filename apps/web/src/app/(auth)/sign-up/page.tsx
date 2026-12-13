import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerEnv } from '@sigil/config';
import { AuthCard, AuthLink } from '@/components/auth/auth-card';
import { DiscordButton } from '@/components/auth/discord-button';
import { SignUpForm } from '@/components/auth/sign-up-form';
import { safeNext } from '@/lib/safe-next';
import { getSession } from '@/server/session';

export const metadata: Metadata = { title: 'Create account' };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === 'string' ? params.next : null);
  if (await getSession()) redirect(next);
  const discordEnabled = Boolean(getServerEnv().DISCORD_CLIENT_ID);

  return (
    <AuthCard
      title="Create your Sigil account"
      description="Free to start. No card required."
      footer={
        <>
          Already have an account? <AuthLink href="/sign-in">Sign in</AuthLink>
        </>
      }
    >
      {discordEnabled ? (
        <>
          <DiscordButton next="/onboarding" label="Sign up with Discord" />
          <div className="flex items-center gap-3 text-xs text-fg-subtle">
            <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : null}
      <SignUpForm next={next} />
    </AuthCard>
  );
}
