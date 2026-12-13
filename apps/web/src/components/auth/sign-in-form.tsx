'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { AuthLink } from './auth-card';
import { formText } from '@/lib/form';

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = formText(form, 'email').trim();
    const password = formText(form, 'password');
    setPending(true);
    setError(null);
    setUnverifiedEmail(null);
    const { data, error: signInError } = await authClient.signIn.email({ email, password });
    if (signInError) {
      setPending(false);
      if (signInError.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(email);
        return;
      }
      setError(
        signInError.status === 429
          ? (signInError.message ?? 'Too many attempts. Wait a moment and try again.')
          : signInError.code === 'INVALID_EMAIL_OR_PASSWORD'
            ? 'Incorrect email or password.'
            : (signInError.message ?? 'Could not sign you in.'),
      );
      return;
    }
    // When 2FA is enabled the client plugin redirects to /two-factor instead.
    if (data && !('twoFactorRedirect' in data && data.twoFactorRedirect)) {
      router.replace(next);
      router.refresh();
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {unverifiedEmail ? (
        <Alert tone="warning" title="Confirm your email first">
          We sent a new confirmation link to {unverifiedEmail}.{' '}
          <AuthLink href={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`}>
            Need another?
          </AuthLink>
        </Alert>
      ) : null}
      <Field id="email" label="Email">
        <Input id="email" name="email" type="email" autoComplete="email" required autoFocus />
      </Field>
      <Field
        id="password"
        label="Password"
        action={
          <AuthLink href="/forgot-password">
            <span className="text-xs font-normal text-fg-muted">Forgot password?</span>
          </AuthLink>
        }
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </Field>
      <Button type="submit" size="lg" loading={pending}>
        Sign in
      </Button>
    </form>
  );
}
