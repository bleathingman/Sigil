'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { formText } from '@/lib/form';

export function SignUpForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = formText(form, 'name').trim();
    const email = formText(form, 'email').trim();
    const password = formText(form, 'password');
    if (password.length < 10) {
      setError('Use at least 10 characters for your password.');
      return;
    }
    setPending(true);
    setError(null);
    // After confirming their email, people who came from an invitation go straight back to it.
    const callbackURL = next !== '/dashboard' ? next : '/onboarding';
    const { error: signUpError } = await authClient.signUp.email({
      name,
      email,
      password,
      callbackURL,
    });
    setPending(false);
    if (signUpError) {
      setError(
        signUpError.status === 429
          ? 'Too many sign-up attempts from your network. Try again later.'
          : (signUpError.message ?? 'Could not create your account.'),
      );
      return;
    }
    // Identical outcome whether or not the address was already registered (no account enumeration).
    router.push(`/verify-email?email=${encodeURIComponent(email)}`);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Field id="name" label="Name">
        <Input id="name" name="name" autoComplete="name" required maxLength={80} autoFocus />
      </Field>
      <Field id="email" label="Work email">
        <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
      </Field>
      <Field
        id="password"
        label="Password"
        hint="At least 10 characters. Avoid passwords you use elsewhere."
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={128}
          aria-describedby="password-desc"
        />
      </Field>
      <Button type="submit" size="lg" loading={pending}>
        Create account
      </Button>
    </form>
  );
}
