import type { Metadata } from 'next';
import Link from 'next/link';
import { getInvitationByToken } from '@sigil/core/invitations';
import { AuthCard, AuthLink } from '@/components/auth/auth-card';
import { Logo } from '@/components/brand/logo';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getSession } from '@/server/session';
import { AcceptInvitationButton } from './accept-button';

export const metadata: Metadata = { title: 'Invitation', robots: { index: false } };

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [invitation, session] = await Promise.all([getInvitationByToken(token), getSession()]);
  const next = encodeURIComponent(`/invite/${token}`);

  let body;
  if (!invitation || invitation.state !== 'pending') {
    body = (
      <AuthCard
        title="Invitation unavailable"
        footer={<AuthLink href="/dashboard">Go to dashboard</AuthLink>}
      >
        <Alert tone="danger">
          {invitation?.state === 'expired'
            ? 'This invitation has expired. Ask for a new one.'
            : invitation?.state === 'accepted'
              ? 'This invitation was already accepted.'
              : 'This invitation link is invalid or was revoked.'}
        </Alert>
      </AuthCard>
    );
  } else {
    const roleLabel = invitation.role.toLowerCase();
    const description = (
      <>
        {invitation.invitedBy?.name ?? 'A workspace admin'} invited{' '}
        <span className="text-fg">{invitation.email}</span> to join as {roleLabel}.
      </>
    );
    body = (
      <AuthCard title={`Join ${invitation.workspace.name}`} description={description}>
        {!session ? (
          <div className="grid gap-2">
            <Button asChild size="lg">
              <Link href={`/sign-up?next=${next}`}>Create an account</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href={`/sign-in?next=${next}`}>Sign in</Link>
            </Button>
          </div>
        ) : session.user.email.toLowerCase() !== invitation.email.toLowerCase() ? (
          <Alert tone="warning" title="Different account">
            You are signed in as {session.user.email}. Sign in as {invitation.email} to accept this
            invitation.
          </Alert>
        ) : (
          <AcceptInvitationButton token={token} />
        )}
      </AuthCard>
    );
  }

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr]">
      <header className="px-6 py-5">
        <Link href="/" aria-label="Sigil home">
          <Logo />
        </Link>
      </header>
      <main className="flex items-start justify-center px-5 pt-[8vh] pb-16">
        <div className="w-full max-w-sm animate-pop-in">{body}</div>
      </main>
    </div>
  );
}
