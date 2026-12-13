'use client';
import { useActionState } from 'react';
import { createWorkspaceAction } from '@/app/onboarding/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

export function CreateWorkspaceForm() {
  const [state, formAction, pending] = useActionState(createWorkspaceAction, null);
  const error = state && !state.ok ? state.error : null;
  return (
    <form action={formAction} className="grid gap-4">
      {error && !error.fieldErrors ? <Alert tone="danger">{error.message}</Alert> : null}
      <Field
        id="name"
        label="Workspace name"
        hint="Usually your studio, team or project name. You can change it later."
        error={error?.fieldErrors?.name}
      >
        <Input
          id="name"
          name="name"
          required
          minLength={2}
          maxLength={48}
          autoFocus
          placeholder="Acme Scripts"
          aria-describedby="name-desc"
          aria-invalid={Boolean(error?.fieldErrors?.name)}
        />
      </Field>
      <Button type="submit" size="lg" loading={pending}>
        Create workspace
      </Button>
    </form>
  );
}
