import { Check, Circle, History } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getWorkspaceOverview } from '@sigil/core/overview';
import { PageHeader } from '@/components/dashboard/page-header';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { describeAudit } from '@/lib/audit-labels';
import { cn, timeAgo } from '@/lib/utils';
import { getSession, requireWorkspace } from '@/server/session';

export const metadata: Metadata = { title: 'Overview' };

export default async function OverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const [overview, session] = await Promise.all([getWorkspaceOverview(ctx), getSession()]);

  const steps = [
    { label: 'Confirm your email', done: ctx.actor.emailVerified },
    { label: 'Create a workspace', done: true },
    {
      label: 'Turn on two-factor authentication',
      done: Boolean(session?.user.twoFactorEnabled),
      href: '/account#security',
    },
    {
      label: 'Invite your team',
      done: overview.memberCount > 1 || overview.pendingInvitations > 0,
      href: `/w/${slug}/settings#members`,
    },
    { label: 'Create your first service', done: false, soon: 'Phase 2' },
  ];
  const completed = steps.filter((s) => s.done).length;

  return (
    <>
      <PageHeader
        title="Overview"
        description={
          <>
            {ctx.workspace.name} · <span className="text-fg">{overview.planName}</span> plan
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Get set up</CardTitle>
              <CardDescription>
                {completed} of {steps.length} done
              </CardDescription>
            </div>
            <div
              className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-3"
              aria-hidden="true"
            >
              <div
                className="h-full bg-accent transition-all"
                style={{ width: `${(completed / steps.length) * 100}%` }}
              />
            </div>
          </CardHeader>
          <CardContent className="grid gap-1 px-2 pb-2">
            {steps.map((step) => {
              const content = (
                <>
                  <span
                    className={cn(
                      'flex size-5 items-center justify-center rounded-full border',
                      step.done
                        ? 'border-success/40 bg-success-soft text-success'
                        : 'border-border-strong text-fg-subtle',
                    )}
                  >
                    {step.done ? (
                      <Check className="size-3" />
                    ) : (
                      <Circle className="size-2 fill-current" />
                    )}
                  </span>
                  <span
                    className={cn(
                      'flex-1 text-[13px]',
                      step.done ? 'text-fg-muted line-through decoration-fg-subtle' : 'text-fg',
                    )}
                  >
                    {step.label}
                  </span>
                  {step.soon ? <Badge>{step.soon}</Badge> : null}
                </>
              );
              return step.href && !step.done ? (
                <Link
                  key={step.label}
                  href={step.href}
                  className="flex items-center gap-3 rounded-md px-3 py-2 transition-colors hover:bg-surface-2"
                >
                  {content}
                </Link>
              ) : (
                <div key={step.label} className="flex items-center gap-3 px-3 py-2">
                  {content}
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Team</CardTitle>
              <CardDescription>
                {overview.memberCount} {overview.memberCount === 1 ? 'member' : 'members'}
                {overview.pendingInvitations > 0 ? ` · ${overview.pendingInvitations} pending` : ''}
              </CardDescription>
            </div>
            <Link
              href={`/w/${slug}/settings#members`}
              className="text-[13px] text-fg-muted hover:text-fg"
            >
              Manage
            </Link>
          </CardHeader>
          <CardContent>
            <p className="text-[13px] text-fg-muted">
              Workspace created {timeAgo(overview.createdAt)}. You are{' '}
              <span className="text-fg">{ctx.membership.role.toLowerCase()}</span>.
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>Changes made in this workspace, newest first.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {overview.recentActivity.length === 0 ? (
              <EmptyState
                icon={History}
                title="No activity yet"
                description="Changes to this workspace will appear here."
              />
            ) : (
              <ol className="grid">
                {overview.recentActivity.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center gap-3 border-b border-border py-2.5 last:border-0"
                  >
                    <Avatar name={entry.actorLabel ?? 'System'} className="size-6 text-[10px]" />
                    <p className="min-w-0 flex-1 truncate text-[13px]">
                      <span className="font-medium">{entry.actorLabel ?? 'System'}</span>{' '}
                      <span className="text-fg-muted">
                        {describeAudit(entry.action, entry.metadata)}
                      </span>
                    </p>
                    <time
                      dateTime={entry.createdAt.toISOString()}
                      className="shrink-0 text-xs text-fg-subtle tabular"
                    >
                      {timeAgo(entry.createdAt)}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
