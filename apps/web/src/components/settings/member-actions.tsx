'use client';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import {
  changeRoleAction,
  removeMemberAction,
  revokeInvitationAction,
} from '@/app/w/[slug]/settings/actions';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Select } from '@/components/ui/input';

function label(role: string) {
  return role.charAt(0) + role.slice(1).toLowerCase();
}

export function MemberRoleSelect({
  slug,
  membershipId,
  role,
  options,
  disabled,
}: {
  slug: string;
  membershipId: string;
  role: string;
  options: string[];
  disabled: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState(role);
  if (disabled) return <span className="text-[13px] text-fg-muted">{label(role)}</span>;
  const choices = options.includes(role) ? options : [role, ...options];
  return (
    <Select
      aria-label="Role"
      value={value}
      disabled={pending}
      className="h-7 w-32 text-xs"
      onChange={(event) => {
        const next = event.target.value;
        const previous = value;
        setValue(next);
        startTransition(async () => {
          const result = await changeRoleAction(slug, membershipId, next);
          if (result.ok) toast.success(`Role changed to ${label(next)}`);
          else {
            setValue(previous);
            toast.error(result.error.message);
          }
        });
      }}
    >
      {choices.map((option) => (
        <option key={option} value={option}>
          {label(option)}
        </option>
      ))}
    </Select>
  );
}

export function RemoveMemberButton({
  slug,
  membershipId,
  name,
  isSelf,
}: {
  slug: string;
  membershipId: string;
  name: string;
  isSelf: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          {isSelf ? 'Leave' : 'Remove'}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader
          title={isSelf ? 'Leave this workspace?' : `Remove ${name}?`}
          description={
            isSelf
              ? 'You will lose access immediately. Someone will need to invite you again.'
              : 'They will lose access immediately. Their past activity stays in the audit log.'
          }
        />
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <Button
            variant="danger"
            loading={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await removeMemberAction(slug, membershipId);
                if (result && !result.ok) toast.error(result.error.message);
                else {
                  toast.success(isSelf ? 'You left the workspace' : `${name} was removed`);
                  setOpen(false);
                }
              })
            }
          >
            {isSelf ? 'Leave workspace' : 'Remove member'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RevokeInvitationButton({
  slug,
  invitationId,
}: {
  slug: string;
  invitationId: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await revokeInvitationAction(slug, invitationId);
          if (result.ok) toast.success('Invitation revoked');
          else toast.error(result.error.message);
        })
      }
    >
      Revoke
    </Button>
  );
}
