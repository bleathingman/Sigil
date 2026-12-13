'use client';
import { Monitor } from 'lucide-react';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { revokeSessionAction } from '@/app/account/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface SessionRow {
  id: string;
  device: string;
  ipAddress: string | null;
  lastActive: string;
  current: boolean;
}

function RevokeButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await revokeSessionAction(id);
          if (result.ok) toast.success('Session signed out');
          else toast.error(result.error.message);
        })
      }
    >
      Sign out
    </Button>
  );
}

export function SessionList({ sessions }: { sessions: SessionRow[] }) {
  return (
    <ul className="grid">
      {sessions.map((session) => (
        <li
          key={session.id}
          className="flex items-center gap-3 border-b border-border py-3 last:border-0"
        >
          <Monitor className="size-4 shrink-0 text-fg-subtle" aria-hidden="true" />
          <div className="grid min-w-0 flex-1 leading-tight">
            <span className="flex items-center gap-2 text-[13px] font-medium">
              {session.device}
              {session.current ? <Badge tone="success">This device</Badge> : null}
            </span>
            <span className="truncate text-xs text-fg-subtle">
              {session.ipAddress ?? 'Unknown IP'} · active {session.lastActive}
            </span>
          </div>
          {session.current ? null : <RevokeButton id={session.id} />}
        </li>
      ))}
    </ul>
  );
}
