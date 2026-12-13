type Metadata = Record<string, unknown> | null;

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** Human-readable sentence for an audit action (actor name is rendered separately). */
export function describeAudit(action: string, metadata: unknown): string {
  const m = (metadata && typeof metadata === 'object' ? metadata : null) as Metadata;
  switch (action) {
    case 'workspace.created':
      return 'created the workspace';
    case 'workspace.updated':
      return `renamed the workspace to “${str((m?.to as Metadata)?.name)}”`;
    case 'invitation.created':
      return `invited ${str(m?.email)} as ${str(m?.role).toLowerCase()}`;
    case 'invitation.revoked':
      return 'revoked an invitation';
    case 'invitation.accepted':
      return `joined as ${str(m?.role).toLowerCase()}`;
    case 'member.role_changed':
      return `changed ${str(m?.email)}’s role to ${str(m?.to).toLowerCase()}`;
    case 'member.removed':
      return `removed ${str(m?.email)}`;
    case 'member.left':
      return 'left the workspace';
    default:
      return action.replaceAll('.', ' ').replaceAll('_', ' ');
  }
}
