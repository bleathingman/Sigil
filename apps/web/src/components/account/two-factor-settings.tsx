'use client';
import { ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { QrCode } from './qr-code';
import { formText } from '@/lib/form';

type Step =
  | { kind: 'idle' }
  | { kind: 'password'; purpose: 'enable' | 'disable' | 'regenerate' }
  | { kind: 'scan'; totpURI: string; backupCodes: string[] }
  | { kind: 'codes'; backupCodes: string[] };

function secretFromUri(uri: string): string {
  try {
    return new URL(uri).searchParams.get('secret') ?? '';
  } catch {
    return '';
  }
}

export function TwoFactorSettings({
  enabled,
  hasPassword,
}: {
  enabled: boolean;
  hasPassword: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setStep({ kind: 'idle' });
    setError(null);
  }

  async function onPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step.kind !== 'password') return;
    const password = formText(new FormData(event.currentTarget), 'password');
    setPending(true);
    setError(null);
    if (step.purpose === 'enable') {
      const { data, error: err } = await authClient.twoFactor.enable({ password });
      setPending(false);
      if (err || !data)
        return setError(
          err?.code === 'INVALID_PASSWORD'
            ? 'Incorrect password.'
            : (err?.message ?? 'Could not start setup.'),
        );
      if (data.method !== 'totp')
        return setError('Unexpected two-factor method returned by the server.');
      setStep({ kind: 'scan', totpURI: data.totpURI, backupCodes: data.backupCodes });
    } else if (step.purpose === 'disable') {
      const { error: err } = await authClient.twoFactor.disable({ password });
      setPending(false);
      if (err)
        return setError(
          err.code === 'INVALID_PASSWORD'
            ? 'Incorrect password.'
            : (err.message ?? 'Could not disable two-factor authentication.'),
        );
      toast.success('Two-factor authentication disabled');
      close();
      router.refresh();
    } else {
      const { data, error: err } = await authClient.twoFactor.generateBackupCodes({ password });
      setPending(false);
      if (err || !data)
        return setError(
          err?.code === 'INVALID_PASSWORD'
            ? 'Incorrect password.'
            : (err?.message ?? 'Could not generate codes.'),
        );
      setStep({ kind: 'codes', backupCodes: data.backupCodes });
    }
  }

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step.kind !== 'scan') return;
    const code = formText(new FormData(event.currentTarget), 'code').replace(/\s+/g, '');
    setPending(true);
    setError(null);
    const { error: err } = await authClient.twoFactor.verifyTotp({ code });
    setPending(false);
    if (err)
      return setError('That code is not valid. Check your device clock and try the next code.');
    toast.success('Two-factor authentication is on');
    setStep({ kind: 'codes', backupCodes: step.backupCodes });
    router.refresh();
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheck
            className={enabled ? 'size-5 text-success' : 'size-5 text-fg-subtle'}
            aria-hidden="true"
          />
          <div className="grid gap-0.5">
            <p className="text-[13px] font-medium">
              Authenticator app{' '}
              {enabled ? (
                <Badge tone="success" className="ml-1">
                  On
                </Badge>
              ) : (
                <Badge className="ml-1">Off</Badge>
              )}
            </p>
            <p className="text-xs text-fg-muted">
              Require a 6-digit code from an app like 1Password, Authy or Google Authenticator.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {enabled ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStep({ kind: 'password', purpose: 'regenerate' })}
              >
                New backup codes
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStep({ kind: 'password', purpose: 'disable' })}
              >
                Disable
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              disabled={!hasPassword}
              onClick={() => setStep({ kind: 'password', purpose: 'enable' })}
            >
              Enable
            </Button>
          )}
        </div>
      </div>
      {!hasPassword && !enabled ? (
        <p className="mt-3 text-xs text-fg-subtle">
          Set a password first (via “Forgot password”) to enable two-factor authentication.
        </p>
      ) : null}

      <Dialog open={step.kind !== 'idle'} onOpenChange={(open) => (open ? null : close())}>
        <DialogContent className="max-w-md">
          {step.kind === 'password' ? (
            <form onSubmit={onPassword} className="grid gap-4">
              <DialogHeader
                title={
                  step.purpose === 'enable'
                    ? 'Enable two-factor authentication'
                    : step.purpose === 'disable'
                      ? 'Disable two-factor authentication'
                      : 'Generate new backup codes'
                }
                description={
                  step.purpose === 'regenerate'
                    ? 'Your previous backup codes will stop working.'
                    : 'Confirm your password to continue.'
                }
              />
              {error ? <Alert tone="danger">{error}</Alert> : null}
              <Field id="tfa-password" label="Password">
                <Input
                  id="tfa-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  autoFocus
                />
              </Field>
              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="secondary">
                    Cancel
                  </Button>
                </DialogClose>
                <Button
                  type="submit"
                  variant={step.purpose === 'disable' ? 'danger' : 'primary'}
                  loading={pending}
                >
                  Continue
                </Button>
              </DialogFooter>
            </form>
          ) : null}

          {step.kind === 'scan' ? (
            <form onSubmit={onVerify} className="grid gap-4">
              <DialogHeader
                title="Scan the QR code"
                description="Scan it with your authenticator app, then enter the 6-digit code it shows."
              />
              <div className="flex flex-col items-center gap-3">
                <QrCode value={step.totpURI} />
                <details className="w-full text-xs text-fg-muted">
                  <summary className="cursor-pointer">Can’t scan? Enter the key manually</summary>
                  <code className="mt-2 block rounded-sm border border-border bg-bg-subtle p-2 font-mono text-[12px] break-all text-fg">
                    {secretFromUri(step.totpURI)}
                  </code>
                </details>
              </div>
              {error ? <Alert tone="danger">{error}</Alert> : null}
              <Field id="tfa-code" label="Code from your app">
                <Input
                  id="tfa-code"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  required
                  autoFocus
                  className="font-mono tracking-widest"
                />
              </Field>
              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="secondary">
                    Cancel
                  </Button>
                </DialogClose>
                <Button type="submit" loading={pending}>
                  Verify and turn on
                </Button>
              </DialogFooter>
            </form>
          ) : null}

          {step.kind === 'codes' ? (
            <div className="grid gap-4">
              <DialogHeader
                title="Save your backup codes"
                description="Each code works once. Store them somewhere safe — this is the only time they are shown."
              />
              <ul
                className="grid grid-cols-2 gap-1.5 rounded-md border border-border bg-bg-subtle p-3 font-mono text-[13px]"
                data-testid="backup-codes"
              >
                {step.backupCodes.map((code) => (
                  <li key={code}>{code}</li>
                ))}
              </ul>
              <DialogFooter>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await navigator.clipboard.writeText(step.backupCodes.join('\n'));
                    toast.success('Backup codes copied');
                  }}
                >
                  Copy codes
                </Button>
                <Button onClick={close}>I have saved them</Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
