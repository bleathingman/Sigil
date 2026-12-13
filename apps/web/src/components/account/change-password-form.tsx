'use client';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CardContent, CardFooter } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { formText } from '@/lib/form';

export function ChangePasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [pending, setPending] = useState(false);
  if (!hasPassword) {
    return (
      <CardContent>
        <p className="text-[13px] text-fg-muted">
          You signed up with Discord and have no password. Use “Forgot password” on the sign-in page
          to set one.
        </p>
      </CardContent>
    );
  }
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const currentPassword = formText(form, 'current');
    const newPassword = formText(form, 'new');
    if (newPassword.length < 10)
      return toast.error('Use at least 10 characters for your new password.');
    if (newPassword !== formText(form, 'confirm'))
      return toast.error('The new passwords do not match.');
    setPending(true);
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    setPending(false);
    if (error) {
      return toast.error(
        error.code === 'INVALID_PASSWORD'
          ? 'Your current password is incorrect.'
          : (error.message ?? 'Could not change your password.'),
      );
    }
    formEl.reset();
    toast.success('Password changed. Your other sessions were signed out.');
  }
  return (
    <form onSubmit={onSubmit}>
      <CardContent className="grid gap-4 sm:grid-cols-3">
        <Field id="pw-current" label="Current password">
          <Input
            id="pw-current"
            name="current"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        <Field id="pw-new" label="New password">
          <Input
            id="pw-new"
            name="new"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            required
          />
        </Field>
        <Field id="pw-confirm" label="Confirm new password">
          <Input
            id="pw-confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
          />
        </Field>
      </CardContent>
      <CardFooter>
        <p className="text-xs text-fg-subtle">
          Changing your password signs out your other sessions.
        </p>
        <Button type="submit" size="sm" loading={pending}>
          Change password
        </Button>
      </CardFooter>
    </form>
  );
}
