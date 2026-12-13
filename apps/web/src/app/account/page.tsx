import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getServerEnv } from '@sigil/config';
import { findDeletionBlockers, listSignInMethods, listUserSessions } from '@sigil/core/account';
import { ChangePasswordForm } from '@/components/account/change-password-form';
import { DeleteAccount } from '@/components/account/delete-account';
import { DiscordConnection } from '@/components/account/discord-connection';
import { ProfileForm } from '@/components/account/profile-form';
import { SessionList } from '@/components/account/session-list';
import { TwoFactorSettings } from '@/components/account/two-factor-settings';
import { Logo } from '@/components/brand/logo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { describeUserAgent } from '@/lib/user-agent';
import { timeAgo } from '@/lib/utils';
import { getSession, requireUser } from '@/server/session';

export const metadata: Metadata = { title: 'Account' };

export default async function AccountPage() {
  const ctx = await requireUser('/account');
  const session = await getSession();
  const [methods, sessions, blockers] = await Promise.all([
    listSignInMethods(ctx.actor.userId),
    listUserSessions(ctx.actor.userId),
    findDeletionBlockers(ctx.actor.userId),
  ]);
  const hasPassword = methods.some((m) => m.providerId === 'credential');
  const discordAccount = methods.find((m) => m.providerId === 'discord');
  const discordConfigured = Boolean(getServerEnv().DISCORD_CLIENT_ID);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-5">
          <Link href="/" aria-label="Sigil home">
            <Logo />
          </Link>
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 text-[13px] text-fg-muted hover:text-fg"
          >
            <ArrowLeft className="size-3.5" /> Back to dashboard
          </Link>
        </div>
      </header>
      <main className="mx-auto grid max-w-3xl gap-5 px-5 py-8">
        <div className="grid gap-1">
          <h1 className="text-lg font-semibold tracking-tight">Account</h1>
          <p className="text-[13px] text-fg-muted">Your personal profile and security settings.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <ProfileForm name={session?.user.name ?? ''} email={ctx.actor.email} />
        </Card>

        <Card id="security" className="scroll-mt-6">
          <CardHeader>
            <div>
              <CardTitle>Two-factor authentication</CardTitle>
              <CardDescription>Protect your account even if your password leaks.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <TwoFactorSettings
              enabled={Boolean(session?.user.twoFactorEnabled)}
              hasPassword={hasPassword}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
          </CardHeader>
          <ChangePasswordForm hasPassword={hasPassword} />
        </Card>

        {discordConfigured ? (
          <Card>
            <CardHeader>
              <CardTitle>Connected accounts</CardTitle>
            </CardHeader>
            <CardContent>
              <DiscordConnection
                accountId={discordAccount?.accountId ?? null}
                canUnlink={hasPassword}
              />
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Sessions</CardTitle>
              <CardDescription>Devices currently signed in to your account.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="py-0">
            <SessionList
              sessions={sessions.map((s) => ({
                id: s.id,
                device: describeUserAgent(s.userAgent),
                ipAddress: s.ipAddress,
                lastActive: timeAgo(s.updatedAt),
                current: s.id === session?.session.id,
              }))}
            />
          </CardContent>
        </Card>

        <Card className="border-danger/40">
          <CardHeader>
            <div>
              <CardTitle>Delete account</CardTitle>
              <CardDescription>
                Permanently delete your account and the workspaces only you belong to.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <DeleteAccount blockers={blockers} hasPassword={hasPassword} />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
