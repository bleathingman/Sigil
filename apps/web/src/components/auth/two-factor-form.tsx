'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { formText } from '@/lib/form';

export function TwoFactorForm({ next }: { next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<'totp' | 'backup'>('totp');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = formText(form, 'code').replace(/\s+/g, '');
    const trustDevice = form.get('trust') === 'on';
    setPending(true);
    setError(null);
    const { error: verifyError } =
      mode === 'totp'
        ? await authClient.twoFactor.verifyTotp({ code, trustDevice })
        : await authClient.twoFactor.verifyBackupCode({ code, trustDevice });
    setPending(false);
    if (verifyError) {
      setError(
        verifyError.status === 429
          ? 'Too many attempts. Wait a minute and try again.'
          : mode === 'totp'
            ? 'That code is not valid. Codes change every 30 seconds.'
            : 'That backup code is not valid or was already used.',
      );
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {mode === 'totp' ? (
        <Field
          id="code"
          label="Authentication code"
          hint="The 6-digit code from your authenticator app."
        >
          <Input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            maxLength={7}
            required
            autoFocus
            className="font-mono tracking-widest"
            aria-describedby="code-desc"
          />
        </Field>
      ) : (
        <Field
          id="code"
          label="Backup code"
          hint="One of the codes you saved when enabling two-factor authentication."
        >
          <Input
            id="code"
            name="code"
            autoComplete="off"
            maxLength={16}
            required
            autoFocus
            className="font-mono"
            aria-describedby="code-desc"
          />
        </Field>
      )}
      <label className="flex items-center gap-2 text-[13px] text-fg-muted">
        <input type="checkbox" name="trust" className="size-3.5 accent-[var(--accent)]" />
        Trust this device for 30 days
      </label>
      <Button type="submit" size="lg" loading={pending}>
        Verify
      </Button>
      <Button
        type="button"
        variant="link"
        className="justify-self-start text-[13px]"
        onClick={() => {
          setMode(mode === 'totp' ? 'backup' : 'totp');
          setError(null);
        }}
      >
        {mode === 'totp' ? 'Use a backup code instead' : 'Use your authenticator app instead'}
      </Button>
    </form>
  );
}
