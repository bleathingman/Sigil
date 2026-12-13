import { cookies } from 'next/headers';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { listUserWorkspaces } from '@sigil/core/workspaces';
import { LogoMark } from '@/components/brand/logo';
import { MobileNav } from '@/components/dashboard/mobile-nav';
import { DashboardNav } from '@/components/dashboard/nav';
import { UserMenu } from '@/components/dashboard/user-menu';
import { WorkspaceSwitcher } from '@/components/dashboard/workspace-switcher';
import { Alert } from '@/components/ui/alert';
import { THEME_COOKIE, parseTheme } from '@/lib/theme';
import { getSession, requireWorkspace } from '@/server/session';

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const [session, workspaces, cookieStore] = await Promise.all([
    getSession(),
    listUserWorkspaces(ctx.actor.userId),
    cookies(),
  ]);
  const theme = parseTheme(cookieStore.get(THEME_COOKIE)?.value);
  const current = { slug: ctx.workspace.slug, name: ctx.workspace.name, role: ctx.membership.role };
  const switcher = <WorkspaceSwitcher current={current} workspaces={workspaces} />;
  const userMenu = (
    <UserMenu name={session?.user.name ?? ''} email={ctx.actor.email} theme={theme} />
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-bg-subtle lg:flex">
        <div className="grid gap-3 p-3">
          <Link
            href="/"
            className="flex items-center gap-2 px-1.5 pt-1 text-sm font-semibold"
            aria-label="Sigil home"
          >
            <LogoMark /> Sigil
          </Link>
          {switcher}
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-2">
          <DashboardNav slug={slug} />
        </div>
        <div className="border-t border-border p-2">{userMenu}</div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b border-border bg-bg/90 px-3 backdrop-blur lg:hidden">
          <MobileNav slug={slug} header={switcher} footer={userMenu} />
          <span className="flex items-center gap-2 text-sm font-semibold">
            <LogoMark /> {ctx.workspace.name}
          </span>
        </header>
        {ctx.workspace.status !== 'ACTIVE' ? (
          <div className="px-5 pt-5 lg:px-8">
            <Alert tone="danger" title="This workspace is suspended">
              You can still view data, but changes are disabled. Contact support to restore access.
            </Alert>
          </div>
        ) : null}
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
