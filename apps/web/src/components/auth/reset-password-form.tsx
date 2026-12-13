'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { formText } from '@/lib/form';

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = formText(form, 'password');
    const confirm = formText(form, 'confirm');
    if (newPassword.length < 10) return setError('Use at least 10 characters.');
    if (newPassword !== confirm) return setError('The two passwords do not match.');
    setPending(true);
    setError(null);
    const { error: resetError } = await authClient.resetPassword({ newPassword, token });
    setPending(false);
    if (resetError) {
      setError(
        resetError.code === 'INVALID_TOKEN'
          ? 'This reset link is invalid or has expired. Request a new one.'
          : (resetError.message ?? 'Could not reset your password.'),
      );
      return;
    }
    router.replace('/sign-in?notice=password-reset');
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Field
        id="password"
        label="New password"
        hint="At least 10 characters. All other sessions will be signed out."
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={128}
          autoFocus
          aria-describedby="password-desc"
        />
      </Field>
      <Field id="confirm" label="Confirm new password">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" size="lg" loading={pending}>
        Set new password
      </Button>
    </form>
  );
}
