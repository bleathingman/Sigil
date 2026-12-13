'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';

export function DiscordConnection({
  accountId,
  canUnlink,
}: {
  accountId: string | null;
  canUnlink: boolean;
}) {
  const linked = accountId !== null;
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="grid gap-0.5">
        <p className="text-[13px] font-medium">
          Discord{' '}
          {linked ? (
            <Badge tone="success" className="ml-1">
              Connected
            </Badge>
          ) : (
            <Badge className="ml-1">Not connected</Badge>
          )}
        </p>
        <p className="text-xs text-fg-muted">
          Sign in with Discord and, later, run Sigil commands from your server.
        </p>
      </div>
      {linked ? (
        <Button
          variant="outline"
          size="sm"
          loading={pending}
          disabled={!canUnlink}
          title={
            canUnlink ? undefined : 'Set a password before disconnecting your only sign-in method'
          }
          onClick={async () => {
            setPending(true);
            const { error } = await authClient.unlinkAccount({ accountId: accountId ?? '' });
            setPending(false);
            if (error) {
              // Unlinking requires a sign-in within the last 15 minutes (session.freshAge).
              return toast.error(
                error.code === 'SESSION_NOT_FRESH'
                  ? 'For your security, sign out and sign in again, then disconnect Discord within 15 minutes.'
                  : (error.message ?? 'Could not disconnect Discord.'),
              );
            }
            toast.success('Discord disconnected');
            router.refresh();
          }}
        >
          Disconnect
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          loading={pending}
          onClick={async () => {
            setPending(true);
            const { error } = await authClient.linkSocial({
              provider: 'discord',
              callbackURL: '/account',
            });
            if (error) {
              setPending(false);
              toast.error(error.message ?? 'Could not connect Discord.');
            }
          }}
        >
          Connect Discord
        </Button>
      )}
    </div>
  );
}
