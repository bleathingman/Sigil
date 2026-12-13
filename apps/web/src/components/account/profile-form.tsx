'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CardContent, CardFooter } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { formText } from '@/lib/form';

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = formText(new FormData(event.currentTarget), 'name').trim();
    if (next.length < 1 || next.length > 80) return toast.error('Use 1 to 80 characters.');
    setPending(true);
    const { error } = await authClient.updateUser({ name: next });
    setPending(false);
    if (error) return toast.error(error.message ?? 'Could not update your profile.');
    toast.success('Profile updated');
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit}>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <Field id="profile-name" label="Name">
          <Input id="profile-name" name="name" defaultValue={name} maxLength={80} required />
        </Field>
        <Field
          id="profile-email"
          label="Email"
          hint="Contact support to change your email address."
        >
          <Input id="profile-email" value={email} readOnly disabled />
        </Field>
      </CardContent>
      <CardFooter>
        <span />
        <Button type="submit" size="sm" loading={pending}>
          Save
        </Button>
      </CardFooter>
    </form>
  );
}
