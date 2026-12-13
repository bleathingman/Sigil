'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';

export function ResendVerification({ email }: { email: string }) {
  const [pending, setPending] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  return (
    <Button
      type="button"
      variant="secondary"
      size="lg"
      loading={pending}
      disabled={!email || cooldown}
      onClick={async () => {
        setPending(true);
        const { error } = await authClient.sendVerificationEmail({
          email,
          callbackURL: '/onboarding',
        });
        setPending(false);
        if (error) {
          toast.error(
            error.status === 429
              ? 'Too many requests. Try again later.'
              : 'Could not send the email.',
          );
          return;
        }
        toast.success('If that address needs confirming, a new link is on its way.');
        setCooldown(true);
        setTimeout(() => setCooldown(false), 30_000);
      }}
    >
      Resend confirmation email
    </Button>
  );
}
