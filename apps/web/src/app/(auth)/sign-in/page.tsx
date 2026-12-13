import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerEnv } from '@sigil/config';
import { AuthCard, AuthLink } from '@/components/auth/auth-card';
import { DiscordButton } from '@/components/auth/discord-button';
import { SignInForm } from '@/components/auth/sign-in-form';
import { Alert } from '@/components/ui/alert';
import { safeNext } from '@/lib/safe-next';
import { getSession } from '@/server/session';

export const metadata: Metadata = { title: 'Sign in' };

const ERRORS: Record<string, { tone: 'danger' | 'success' | 'info'; text: string }> = {
  suspended: {
    tone: 'danger',
    text: 'This account is suspended. Contact support if you think this is a mistake.',
  },
  oauth: {
    tone: 'danger',
    text: 'Discord sign-in failed. If you already have a Sigil account with this email, sign in with your password and link Discord from your account settings.',
  },
  account_not_linked: {
    tone: 'danger',
    text: 'An account with this email already exists. Sign in with your password, then link Discord from your account settings.',
  },
  invalid_token: {
    tone: 'danger',
    text: 'That link is invalid or has expired. Request a new one.',
  },
  token_expired: { tone: 'danger', text: 'That link has expired. Request a new one.' },
  'password-reset': {
    tone: 'success',
    text: 'Your password was changed. Sign in with your new password.',
  },
  'account-deleted': { tone: 'info', text: 'Your account has been deleted.' },
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === 'string' ? params.next : null);
  if (await getSession()) redirect(next);
  const notice = ERRORS[String(params.error ?? params.notice ?? '').toLowerCase()];
  const discordEnabled = Boolean(getServerEnv().DISCORD_CLIENT_ID);

  return (
    <AuthCard
      title="Sign in to Sigil"
      footer={
        <>
          New here?{' '}
          <AuthLink
            href={`/sign-up${next !== '/dashboard' ? `?next=${encodeURIComponent(next)}` : ''}`}
          >
            Create an account
          </AuthLink>
        </>
      }
    >
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      {discordEnabled ? (
        <>
          <DiscordButton next={next} />
          <div className="flex items-center gap-3 text-xs text-fg-subtle">
            <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : null}
      <SignInForm next={next} />
    </AuthCard>
  );
}
