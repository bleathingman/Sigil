'use client';
import { useActionState, useEffect } from 'react';
import { toast } from 'sonner';
import { updateWorkspaceAction } from '@/app/w/[slug]/settings/actions';
import { Button } from '@/components/ui/button';
import { CardContent, CardFooter } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

export function WorkspaceGeneralForm({
  slug,
  name,
  canEdit,
}: {
  slug: string;
  name: string;
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(updateWorkspaceAction.bind(null, slug), null);
  useEffect(() => {
    if (state?.ok) toast.success('Workspace updated');
    else if (state && !state.error.fieldErrors) toast.error(state.error.message);
  }, [state]);
  const fieldError = state && !state.ok ? state.error.fieldErrors?.name : undefined;
  return (
    <form action={formAction}>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <Field id="ws-name" label="Name" error={fieldError}>
          <Input
            id="ws-name"
            name="name"
            defaultValue={name}
            required
            minLength={2}
            maxLength={48}
            disabled={!canEdit}
            aria-invalid={Boolean(fieldError)}
          />
        </Field>
        <Field id="ws-slug" label="URL" hint="The workspace URL cannot be changed.">
          <Input id="ws-slug" value={`/w/${slug}`} readOnly disabled className="font-mono" />
        </Field>
      </CardContent>
      <CardFooter>
        <p className="text-xs text-fg-subtle">
          {canEdit ? 'Visible to all members.' : 'Only owners and admins can rename the workspace.'}
        </p>
        <Button type="submit" size="sm" loading={pending} disabled={!canEdit}>
          Save
        </Button>
      </CardFooter>
    </form>
  );
}
