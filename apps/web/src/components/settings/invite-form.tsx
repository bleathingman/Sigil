'use client';
import { useActionState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { inviteMemberAction } from '@/app/w/[slug]/settings/actions';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';

export function InviteForm({ slug, roles }: { slug: string; roles: string[] }) {
  const [state, formAction, pending] = useActionState(inviteMemberAction.bind(null, slug), null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(`Invitation sent to ${state.data.email}`);
      formRef.current?.reset();
    } else {
      toast.error(state.error.fieldErrors?.email?.[0] ?? state.error.message);
    }
  }, [state]);
  const defaultRole = roles.includes('DEVELOPER') ? 'DEVELOPER' : roles[roles.length - 1];
  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2 sm:flex-row">
      <label htmlFor="invite-email" className="sr-only">
        Email address
      </label>
      <Input
        id="invite-email"
        name="email"
        type="email"
        required
        placeholder="teammate@example.com"
        className="sm:flex-1"
      />
      <label htmlFor="invite-role" className="sr-only">
        Role
      </label>
      <Select id="invite-role" name="role" defaultValue={defaultRole} className="sm:w-36">
        {roles.map((role) => (
          <option key={role} value={role}>
            {role.charAt(0) + role.slice(1).toLowerCase()}
          </option>
        ))}
      </Select>
      <Button type="submit" loading={pending}>
        Send invite
      </Button>
    </form>
  );
}
