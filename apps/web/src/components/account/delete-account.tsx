'use client';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { formText } from '@/lib/form';

export function DeleteAccount({
  blockers,
  hasPassword,
}: {
  blockers: { name: string; slug: string }[];
  hasPassword: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = formText(new FormData(event.currentTarget), 'password');
    setPending(true);
    setError(null);
    const { error: err } = await authClient.deleteUser({
      ...(hasPassword ? { password } : {}),
      callbackURL: '/sign-in?notice=account-deleted',
    });
    setPending(false);
    if (err)
      return setError(
        err.code === 'INVALID_PASSWORD'
          ? 'Incorrect password.'
          : (err.message ?? 'Could not start account deletion.'),
      );
    setSent(true);
  }

  if (blockers.length > 0) {
    return (
      <Alert tone="warning" title="Transfer ownership first">
        You are the only owner of {blockers.map((b) => b.name).join(', ')}, which still{' '}
        {blockers.length === 1 ? 'has' : 'have'} other members. Make someone else an owner or remove
        the other members, then delete your account.
      </Alert>
    );
  }

  return (
    <Dialog
      onOpenChange={() => {
        setError(null);
        setSent(false);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="danger" size="sm">
          Delete account
        </Button>
      </DialogTrigger>
      <DialogContent>
        {sent ? (
          <div className="grid gap-4">
            <DialogHeader
              title="Check your email"
              description="We sent a confirmation link. Your account is deleted only after you open it (valid for 1 hour)."
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button>Close</Button>
              </DialogClose>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-4">
            <DialogHeader
              title="Delete your account?"
              description="Workspaces where you are the only member are deleted with it. We will email you a link to confirm."
            />
            {error ? <Alert tone="danger">{error}</Alert> : null}
            {hasPassword ? (
              <Field id="delete-password" label="Password">
                <Input
                  id="delete-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  autoFocus
                />
              </Field>
            ) : null}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" variant="danger" loading={pending}>
                Send confirmation email
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
