import { MailCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { AuthCard, AuthLink } from '@/components/auth/auth-card';
import { ResendVerification } from '@/components/auth/resend-verification';

export const metadata: Metadata = { title: 'Confirm your email' };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const email = typeof params.email === 'string' ? params.email.slice(0, 254) : '';
  return (
    <AuthCard
      title="Check your inbox"
      description={
        email ? (
          <>
            If <span className="font-medium text-fg">{email}</span> is new to Sigil, a confirmation
            link is on its way. It expires in 24 hours.
          </>
        ) : (
          'We sent you a confirmation link. It expires in 24 hours.'
        )
      }
      footer={
        <>
          Wrong address? <AuthLink href="/sign-up">Start over</AuthLink> ·{' '}
          <AuthLink href="/sign-in">Sign in</AuthLink>
        </>
      }
    >
      <div className="flex items-center gap-3 rounded-md border border-border bg-surface p-4 text-[13px] text-fg-muted">
        <MailCheck className="size-5 shrink-0 text-accent" aria-hidden="true" />
        Open the link on this device to finish setting up your account. Check spam if it does not
        arrive within a few minutes.
      </div>
      <ResendVerification email={email} />
    </AuthCard>
  );
}
