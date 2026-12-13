'use client';
import { useActionState, useState } from 'react';
import { deleteWorkspaceAction } from '@/app/w/[slug]/settings/actions';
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

export function DeleteWorkspaceButton({ slug, name }: { slug: string; name: string }) {
  const [state, formAction, pending] = useActionState(deleteWorkspaceAction.bind(null, slug), null);
  const [typed, setTyped] = useState('');
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="danger" size="sm">
          Delete workspace
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader
          title={`Delete ${name}?`}
          description="This permanently deletes the workspace, its members, invitations and audit history. This cannot be undone."
        />
        <form action={formAction} className="grid gap-4">
          {state && !state.ok ? <Alert tone="danger">{state.error.message}</Alert> : null}
          <Field
            id="confirmation"
            label={
              <>
                Type <span className="font-mono">{slug}</span> to confirm
              </>
            }
          >
            <Input
              id="confirmation"
              name="confirmation"
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="font-mono"
            />
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="danger" loading={pending} disabled={typed !== slug}>
              Delete permanently
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
